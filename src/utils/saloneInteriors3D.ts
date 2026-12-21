import * as THREE from 'three';

function makeLabelTex(
  bg: string,
  band: string,
  title: string,
  sub: string,
  textColor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 160;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, w, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sub, w / 2, 15);

    ctx.fillStyle = textColor;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(title, w / 2, 68);

    ctx.strokeStyle = band;
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeCrossBoxTex(maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(w / 2 - 11, h / 2 - 30, 22, 60);
    ctx.fillRect(w / 2 - 30, h / 2 - 11, 60, 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function addHollowBoxShell(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  wallT: number,
  backT: number,
  outerMat: THREE.Material,
  innerMat: THREE.Material,
  isSoftwareGl: boolean
) {
  const addPanel = (
    pw: number,
    ph: number,
    pd: number,
    px: number,
    py: number,
    pz: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), mat);
    m.position.set(px, py, pz);
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Back wall
  addPanel(w, h, backT, 0, 0, -d / 2 + backT / 2, innerMat);
  // Left & right side walls
  for (const sx of [-1, 1] as const) {
    addPanel(wallT, h, d, sx * (w / 2 - wallT / 2), 0, 0, outerMat);
  }
  // Top & bottom panels
  addPanel(w - wallT * 2, wallT, d, 0, h / 2 - wallT / 2, 0, outerMat);
  addPanel(w - wallT * 2, wallT, d, 0, -h / 2 + wallT / 2, 0, outerMat);
}

function buildPlateMesh(
  radius: number,
  height: number,
  isSoup: boolean,
  ceramicMat: THREE.Material,
  rimMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const rInner = radius * 0.62;
  const wellY = isSoup ? height * 0.25 : height * 0.35;
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(rInner * 0.85, 0),
    new THREE.Vector2(rInner, wellY),
    new THREE.Vector2(radius, height),
    new THREE.Vector2(radius * 0.96, height + 0.002),
    new THREE.Vector2(rInner * 0.94, wellY + 0.004),
    new THREE.Vector2(0, wellY + 0.003),
  ];
  const plate = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), ceramicMat);
  g.add(plate);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.97, 0.0025, 6, 20),
    rimMat
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height + 0.001;
  g.add(rim);
  return g;
}

function buildGlassMesh(
  rTop: number,
  rBot: number,
  h: number,
  glassMat: THREE.Material,
  rimMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBot, h, 14, 1, true),
    glassMat
  );
  body.position.y = h / 2;
  g.add(body);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(rBot, rBot, Math.min(0.012, h * 0.16), 14),
    glassMat
  );
  base.position.y = Math.min(0.006, h * 0.08);
  g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.0018, 6, 14), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = h;
  g.add(rim);
  return g;
}

function buildWineGlassMesh(glassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.029, 0),
    new THREE.Vector2(0.029, 0.003),
    new THREE.Vector2(0.004, 0.009),
    new THREE.Vector2(0.0035, 0.085),
    new THREE.Vector2(0.028, 0.105),
    new THREE.Vector2(0.035, 0.145),
    new THREE.Vector2(0.029, 0.185),
    new THREE.Vector2(0.026, 0.185),
    new THREE.Vector2(0.032, 0.145),
    new THREE.Vector2(0.025, 0.107),
    new THREE.Vector2(0.002, 0.091),
    new THREE.Vector2(0, 0.091),
  ];
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), glassMat);
  g.add(mesh);
  return g;
}

function buildMugMesh(
  radius: number,
  height: number,
  colorHex: number,
  innerMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.24, metalness: 0.04 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, height, 14), mat);
  body.position.y = height / 2;
  g.add(body);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.006, 14), innerMat);
  rim.position.y = height - 0.001;
  g.add(rim);
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(height * 0.26, radius * 0.13, 6, 12, Math.PI * 1.1),
    mat
  );
  handle.rotation.z = -Math.PI * 0.55;
  handle.position.set(radius * 0.96, height * 0.52, 0);
  g.add(handle);
  return g;
}

function buildMokaPotMesh(): THREE.Group {
  const g = new THREE.Group();
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.24,
    metalness: 0.88,
  });
  const bakeliteMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.42,
    metalness: 0.08,
  });
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.072, 8), aluMat);
  lower.position.y = 0.036;
  g.add(lower);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 12), bakeliteMat);
  ring.position.y = 0.074;
  g.add(ring);

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.082, 8), aluMat);
  upper.position.y = 0.118;
  g.add(upper);

  const lid = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.022, 8), aluMat);
  lid.position.y = 0.17;
  g.add(lid);

  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.006, 0.018, 8), bakeliteMat);
  knob.position.y = 0.186;
  g.add(knob);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.068, 0.028), bakeliteMat);
  handle.position.set(0.052, 0.118, 0);
  handle.rotation.z = -0.18;
  g.add(handle);

  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.028, 4), aluMat);
  spout.position.set(-0.044, 0.146, 0);
  spout.rotation.z = Math.PI * 0.42;
  g.add(spout);

  return g;
}

// ============================================================================
// 1. PENSILE CAPPA (tazzine, bicchierini, moka, zuccheriera, caffè, liquore)
// ============================================================================

export function buildPensileCappaInterior3D(params: {
  width: number;
  height: number;
  bodyDepth: number;
  isDark: boolean;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  outerMat: THREE.Material;
}): THREE.Group {
  const { width, height, bodyDepth, isDark, isSoftwareGl, maxAnisotropy, outerMat } = params;
  const g = new THREE.Group();
  const wallT = 0.018;
  const backT = 0.014;
  const innerMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xd4d4d8 : 0xf4f4f5,
    roughness: 0.46,
    metalness: 0.02,
  });
  const shelfMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xe4e4e7 : 0xfafaf9,
    roughness: 0.38,
    metalness: 0.02,
  });

  addHollowBoxShell(g, width, height, bodyDepth, wallT, backT, outerMat, innerMat, isSoftwareGl);

  const innerW = width - wallT * 2;
  const innerD = bodyDepth - backT - 0.012;
  const shelfThick = 0.016;
  const shelfY = -0.02;
  const midShelf = new THREE.Mesh(
    new THREE.BoxGeometry(innerW, shelfThick, innerD),
    shelfMat
  );
  midShelf.position.set(0, shelfY, backT / 2 - 0.004);
  midShelf.castShadow = !isSoftwareGl;
  midShelf.receiveShadow = true;
  g.add(midShelf);

  const lowerFloorY = -height / 2 + wallT;
  const upperFloorY = shelfY + shelfThick / 2;
  const innerMidZ = -bodyDepth / 2 + backT + innerD / 2;

  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.2, metalness: 0.04 });
  const rimRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.26 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.42,
  });
  const glassRimMat = new THREE.MeshStandardMaterial({ color: 0xf0f9ff, roughness: 0.12 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.22, metalness: 0.88 });
  const coffeeInnerMat = new THREE.MeshStandardMaterial({ color: 0x3b1f14, roughness: 0.55 });

  // Lower shelf: Moka pot, espresso cups + saucers (tazzine), sugar bowl, coffee tin & capsules box
  const moka = buildMokaPotMesh();
  moka.position.set(-innerW * 0.31, lowerFloorY, innerMidZ + 0.03);
  moka.rotation.y = 0.35;
  g.add(moka);

  const smallMoka = buildMokaPotMesh();
  smallMoka.scale.setScalar(0.76);
  smallMoka.position.set(-innerW * 0.14, lowerFloorY, innerMidZ - 0.03);
  smallMoka.rotation.y = -0.4;
  g.add(smallMoka);

  // Espresso cups (tazzine) with saucers
  const cupXs = [innerW * 0.02, innerW * 0.16, innerW * 0.3];
  for (let i = 0; i < cupXs.length; i++) {
    const cx = cupXs[i];
    const cz = innerMidZ + (i % 2 === 0 ? 0.045 : -0.025);
    const saucer = buildPlateMesh(0.046, 0.011, false, ceramicMat, rimRedMat);
    saucer.position.set(cx, lowerFloorY, cz);
    g.add(saucer);
    const cup = buildMugMesh(0.025, 0.044, 0xfafaf9, coffeeInnerMat);
    cup.position.set(cx, lowerFloorY + 0.008, cz);
    cup.rotation.y = i * 0.8;
    g.add(cup);
  }
  // Extra stacked espresso cups at rear
  for (let i = 0; i < 2; i++) {
    const cx = innerW * (0.06 + i * 0.13);
    const cup = buildMugMesh(0.024, 0.042, i === 0 ? 0xf5f5f4 : 0xe7e5e4, ceramicMat);
    cup.position.set(cx, lowerFloorY, innerMidZ - 0.075);
    g.add(cup);
    const cupTop = buildMugMesh(0.024, 0.042, i === 0 ? 0x991b1b : 0x1e293b, ceramicMat);
    cupTop.position.set(cx, lowerFloorY + 0.038, innerMidZ - 0.075);
    g.add(cupTop);
  }

  // Sugar bowl (zuccheriera) + Coffee tin (barattolo caffè)
  const sugarBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.03, 0.056, 14),
    ceramicMat
  );
  sugarBowl.position.set(-innerW * 0.34, lowerFloorY + 0.028, innerMidZ - 0.065);
  g.add(sugarBowl);
  const sugarLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.037, 0.008, 14),
    steelMat
  );
  sugarLid.position.set(-innerW * 0.34, lowerFloorY + 0.06, innerMidZ - 0.065);
  g.add(sugarLid);

  const coffeeTex = makeLabelTex('#3b1f14', '#b45309', 'CAFFÈ', 'ESPRESSO', '#fef3c7', maxAnisotropy);
  const coffeeTin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.125, 16),
    new THREE.MeshStandardMaterial({ map: coffeeTex, roughness: 0.38, metalness: 0.3 })
  );
  coffeeTin.position.set(innerW * 0.36, lowerFloorY + 0.0625, innerMidZ - 0.06);
  g.add(coffeeTin);
  const tinLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.043, 0.043, 0.012, 16),
    steelMat
  );
  tinLid.position.set(innerW * 0.36, lowerFloorY + 0.128, innerMidZ - 0.06);
  g.add(tinLid);

  // Upper shelf: bicchierini (shot & liquor glasses), amaro bottle, small milk pitcher, capsule box
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const gx = -innerW * 0.36 + c * 0.068;
      const gz = innerMidZ + (r === 0 ? 0.055 : -0.02);
      const shot = buildGlassMesh(0.021, 0.016, r === 0 ? 0.058 : 0.068, glassMat, glassRimMat);
      shot.position.set(gx, upperFloorY, gz);
      g.add(shot);
    }
  }

  // Small milk frother pitcher (bricco latte)
  const pitcher = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.038, 0.088, 14),
    steelMat
  );
  pitcher.position.set(innerW * 0.06, upperFloorY + 0.044, innerMidZ + 0.04);
  g.add(pitcher);

  // Espresso capsules box
  const podTex = makeLabelTex('#fef3c7', '#78350f', 'CAPSULE', 'ARABICA', '#451a03', maxAnisotropy);
  const podBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.13, 0.075),
    [
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.48 }),
      new THREE.MeshStandardMaterial({ map: podTex, roughness: 0.42 }),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.48 }),
    ]
  );
  podBox.position.set(innerW * 0.22, upperFloorY + 0.065, innerMidZ - 0.045);
  g.add(podBox);

  // Small dark glass amaro / liqueur bottle
  const bottleMat = new THREE.MeshPhysicalMaterial({
    color: 0x14532d,
    roughness: 0.16,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88,
  });
  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.032, 0.155, 14), bottleMat);
  bottleBody.position.set(innerW * 0.37, upperFloorY + 0.0775, innerMidZ + 0.02);
  g.add(bottleBody);
  const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.028, 0.06, 12), bottleMat);
  bottleNeck.position.set(innerW * 0.37, upperFloorY + 0.185, innerMidZ + 0.02);
  g.add(bottleNeck);
  const bottleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.02, 12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 })
  );
  bottleCap.position.set(innerW * 0.37, upperFloorY + 0.222, innerMidZ + 0.02);
  g.add(bottleCap);

  return g;
}

// ============================================================================
// 2. PENSILE SUD (tazze, bicchieri, piatti piani, fondi e piccoli)
// ============================================================================

export function buildPensileSudInterior3D(params: {
  width: number;
  height: number;
  bodyDepth: number;
  isDark: boolean;
  isSoftwareGl: boolean;
  outerMat: THREE.Material;
}): THREE.Group {
  const { width, height, bodyDepth, isDark, isSoftwareGl, outerMat } = params;
  const g = new THREE.Group();
  const wallT = 0.018;
  const backT = 0.014;
  const innerMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xd4d4d8 : 0xf4f4f5,
    roughness: 0.46,
    metalness: 0.02,
  });
  const shelfMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xe4e4e7 : 0xfafaf9,
    roughness: 0.38,
    metalness: 0.02,
  });

  addHollowBoxShell(g, width, height, bodyDepth, wallT, backT, outerMat, innerMat, isSoftwareGl);

  const innerW = width - wallT * 2;
  const innerD = bodyDepth - backT - 0.012;
  const shelfThick = 0.016;
  const shelfY = -0.01;
  const midShelf = new THREE.Mesh(
    new THREE.BoxGeometry(innerW, shelfThick, innerD),
    shelfMat
  );
  midShelf.position.set(0, shelfY, backT / 2 - 0.004);
  midShelf.castShadow = !isSoftwareGl;
  midShelf.receiveShadow = true;
  g.add(midShelf);

  const lowerFloorY = -height / 2 + wallT;
  const upperFloorY = shelfY + shelfThick / 2;
  const innerMidZ = -bodyDepth / 2 + backT + innerD / 2;

  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.18, metalness: 0.04 });
  const rimBlueMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.25 });
  const rimSageMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.42,
  });
  const glassRimMat = new THREE.MeshStandardMaterial({ color: 0xf0f9ff, roughness: 0.12 });
  const teaInnerMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.35 });

  // Lower shelf: Piatti piani (large), fondi (soup), piccoli (small)
  const plateZ = innerMidZ + 0.008;
  // Stack 1: Piatti piani (left)
  for (let i = 0; i < 6; i++) {
    const p = buildPlateMesh(0.112, 0.015, false, ceramicMat, rimBlueMat);
    p.position.set(-innerW * 0.29, lowerFloorY + i * 0.015, plateZ);
    g.add(p);
  }
  // Stack 2: Piatti fondi (center)
  for (let i = 0; i < 5; i++) {
    const p = buildPlateMesh(0.096, 0.026, true, ceramicMat, rimBlueMat);
    p.position.set(innerW * 0.04, lowerFloorY + i * 0.018, plateZ);
    g.add(p);
  }
  // Stack 3: Piatti piccoli (right)
  for (let i = 0; i < 5; i++) {
    const p = buildPlateMesh(0.076, 0.013, false, ceramicMat, rimSageMat);
    p.position.set(innerW * 0.33, lowerFloorY + i * 0.014, plateZ);
    g.add(p);
  }

  // Upper shelf: Tazze (mugs) on left & Bicchieri (glasses) on right
  const mugColors = [0xfafaf9, 0x0284c7, 0xf59e0b, 0x16a34a, 0xdc2626, 0xe7e5e4];
  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const mug = buildMugMesh(0.036, 0.088, mugColors[i], teaInnerMat);
    mug.position.set(
      -innerW * 0.39 + col * 0.092,
      upperFloorY,
      innerMidZ + (row === 0 ? 0.052 : -0.045)
    );
    mug.rotation.y = (i % 2 === 0 ? 0.35 : -0.25);
    g.add(mug);
  }

  // Glasses (tall tumblers in back row, short water glasses in front row)
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const gx = innerW * 0.1 + c * 0.078;
      const gz = innerMidZ + (r === 0 ? 0.055 : -0.045);
      const gl = buildGlassMesh(
        r === 0 ? 0.031 : 0.03,
        r === 0 ? 0.025 : 0.026,
        r === 0 ? 0.095 : 0.132,
        glassMat,
        glassRimMat
      );
      gl.position.set(gx, upperFloorY, gz);
      g.add(gl);
    }
  }

  return g;
}

// ============================================================================
// 3. MADIA BIANCA SALONE (piatti, bicchieri, tovaglie varie)
// ============================================================================

export function buildMadiaInterior3D(params: {
  width: number;
  bodyH: number;
  bodyDepth: number;
  isDark: boolean;
  isSoftwareGl: boolean;
  outerMat: THREE.Material;
}): THREE.Group {
  const { width, bodyH, bodyDepth, isDark, isSoftwareGl, outerMat } = params;
  const g = new THREE.Group();
  const wallT = 0.02;
  const backT = 0.016;
  const innerMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xd4d4d8 : 0xf4f4f5,
    roughness: 0.48,
    metalness: 0.02,
  });
  const shelfMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xe4e4e7 : 0xfafaf9,
    roughness: 0.38,
    metalness: 0.02,
  });

  addHollowBoxShell(g, width, bodyH, bodyDepth, wallT, backT, outerMat, innerMat, isSoftwareGl);

  const innerW = width - wallT * 2;
  const innerD = bodyDepth - backT - 0.012;
  const innerMidZ = -bodyDepth / 2 + backT + innerD / 2;
  const shelfThick = 0.018;

  const yBottom = -bodyH / 2 + wallT;
  const yShelf1 = -bodyH / 2 + bodyH * 0.34;
  const yShelf2 = -bodyH / 2 + bodyH * 0.67;

  for (const sy of [yShelf1, yShelf2]) {
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, shelfThick, innerD),
      shelfMat
    );
    shelf.position.set(0, sy, backT / 2 - 0.004);
    shelf.castShadow = !isSoftwareGl;
    shelf.receiveShadow = true;
    g.add(shelf);
  }

  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.18, metalness: 0.04 });
  const rimGoldMat = new THREE.MeshStandardMaterial({ color: 0xb8964c, roughness: 0.3, metalness: 0.65 });
  const rimBlueMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.07,
    metalness: 0.14,
    transparent: true,
    opacity: 0.4,
  });
  const glassRimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12 });

  // TOP SHELF (yShelf2): Bicchieri, calici da vino, caraffa vetro & tazzine
  const s2Floor = yShelf2 + shelfThick / 2;
  for (let i = 0; i < 4; i++) {
    const wg = buildWineGlassMesh(glassMat);
    wg.position.set(-innerW * 0.39 + i * 0.088, s2Floor, innerMidZ + 0.07);
    g.add(wg);
  }
  for (let i = 0; i < 3; i++) {
    const wg = buildWineGlassMesh(glassMat);
    wg.position.set(-innerW * 0.34 + i * 0.09, s2Floor, innerMidZ - 0.06);
    g.add(wg);
  }
  // Drinking glasses (tumblers)
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const gl = buildGlassMesh(0.032, 0.026, r === 0 ? 0.108 : 0.138, glassMat, glassRimMat);
      gl.position.set(
        innerW * 0.08 + c * 0.082,
        s2Floor,
        innerMidZ + (r === 0 ? 0.075 : -0.04)
      );
      g.add(gl);
    }
  }
  // Glass carafe (caraffa)
  const carafePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.056, 0),
    new THREE.Vector2(0.062, 0.08),
    new THREE.Vector2(0.034, 0.16),
    new THREE.Vector2(0.042, 0.23),
    new THREE.Vector2(0.039, 0.23),
    new THREE.Vector2(0.031, 0.16),
  ];
  const carafe = new THREE.Mesh(new THREE.LatheGeometry(carafePts, 16), glassMat);
  carafe.position.set(innerW * 0.38, s2Floor, innerMidZ - 0.06);
  g.add(carafe);

  // MIDDLE SHELF (yShelf1): Piatti piani, fondi, piccoli, insalatiera & vassoio
  const s1Floor = yShelf1 + shelfThick / 2;
  for (let i = 0; i < 7; i++) {
    const p = buildPlateMesh(0.125, 0.016, false, ceramicMat, rimGoldMat);
    p.position.set(-innerW * 0.31, s1Floor + i * 0.016, innerMidZ + 0.02);
    g.add(p);
  }
  for (let i = 0; i < 6; i++) {
    const p = buildPlateMesh(0.105, 0.028, true, ceramicMat, rimBlueMat);
    p.position.set(-innerW * 0.02, s1Floor + i * 0.018, innerMidZ + 0.02);
    g.add(p);
  }
  for (let i = 0; i < 6; i++) {
    const p = buildPlateMesh(0.084, 0.014, false, ceramicMat, rimGoldMat);
    p.position.set(innerW * 0.25, s1Floor + i * 0.015, innerMidZ + 0.04);
    g.add(p);
  }
  // Large serving salad bowl (insalatiera) behind small plates
  const bowlPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.068, 0),
    new THREE.Vector2(0.118, 0.095),
    new THREE.Vector2(0.112, 0.098),
    new THREE.Vector2(0.062, 0.012),
    new THREE.Vector2(0, 0.012),
  ];
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry(bowlPts, 20),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.26 })
  );
  bowl.position.set(innerW * 0.28, s1Floor, innerMidZ - 0.11);
  g.add(bowl);

  // BOTTOM SHELF (yBottom): Tovaglie varie (folded stacks of linens, tablecloths, runners & napkins)
  const addFoldedStack = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    colors: number[]
  ) => {
    let curY = yBottom;
    for (let i = 0; i < colors.length; i++) {
      const th = 0.036 + (i % 2) * 0.01;
      const mat = new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.9, metalness: 0.0 });
      const linen = new THREE.Mesh(new THREE.BoxGeometry(w - (i % 2) * 0.012, th, d), mat);
      linen.position.set(cx + (i % 2 === 0 ? 0.004 : -0.004), curY + th / 2, cz);
      linen.rotation.y = (i % 2 === 0 ? 0.03 : -0.025);
      linen.castShadow = !isSoftwareGl;
      linen.receiveShadow = true;
      g.add(linen);
      // Folded fabric rounded edge lip facing front
      const fold = new THREE.Mesh(
        new THREE.CylinderGeometry(th * 0.48, th * 0.48, w - (i % 2) * 0.012, 8),
        mat
      );
      fold.rotation.z = Math.PI / 2;
      fold.rotation.y = linen.rotation.y;
      fold.position.set(linen.position.x, curY + th / 2, cz + d / 2 - 0.003);
      g.add(fold);
      curY += th + 0.002;
    }
  };

  addFoldedStack(-innerW * 0.27, innerMidZ + 0.02, 0.34, 0.3, [
    0x1e3a8a, // blu notte
    0xe7e5e4, // lino crema
    0x9f1239, // bordeaux
    0xf5f5f4, // bianco
    0x4d7c0f, // salvia
  ]);
  addFoldedStack(innerW * 0.14, innerMidZ + 0.04, 0.31, 0.26, [
    0xd6c7b2, // beige
    0xc2410c, // terracotta
    0xfafaf9, // bianca
    0x334155, // grigio antracite
  ]);
  // Smaller napkins stack (tovaglioli)
  addFoldedStack(innerW * 0.37, innerMidZ - 0.06, 0.14, 0.15, [
    0xfef2f2,
    0xfca5a5,
    0x991b1b,
  ]);
  // Standing linen table runner roll
  const runner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.26, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2d5c1, roughness: 0.92 })
  );
  runner.rotation.z = Math.PI / 2;
  runner.position.set(-innerW * 0.1, yBottom + 0.24, innerMidZ - 0.06);
  g.add(runner);

  return g;
}

// ============================================================================
// 4. CASSETTONI SOTTO TV (sx: medicine e altro · dx: buste e bustine)
// ============================================================================

export function buildTvLowboardDrawerContents3D(params: {
  side: 'sx' | 'dx';
  innerW: number;
  innerD: number;
  bottomY: number;
  maxAnisotropy: number;
}): THREE.Group {
  const { side, innerW, innerD, bottomY, maxAnisotropy } = params;
  const g = new THREE.Group();

  if (side === 'sx') {
    // Medicine e altro: farmaci, sciroppo, vitamine, kit pronto soccorso, termometro, fazzoletti
    const makeMedBox = (
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      bg: string,
      band: string,
      title: string,
      sub: string,
      textCol: string,
      rotY = 0
    ) => {
      const tex = makeLabelTex(bg, band, title, sub, textCol, maxAnisotropy);
      const sideMat = new THREE.MeshStandardMaterial({ color: bg, roughness: 0.5 });
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      m.position.set(x, bottomY + h / 2, z);
      m.rotation.y = rotY;
      g.add(m);
    };

    // First-aid box with red cross
    const faTex = makeCrossBoxTex(maxAnisotropy);
    const faSideMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 });
    const faTopMat = new THREE.MeshStandardMaterial({ map: faTex, roughness: 0.32 });
    const faBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.17), [
      faSideMat,
      faSideMat,
      faTopMat,
      faSideMat,
      faSideMat,
      faSideMat,
    ]);
    faBox.position.set(-innerW * 0.33, bottomY + 0.055, -innerD * 0.14);
    g.add(faBox);

    // Medicine boxes
    makeMedBox(-innerW * 0.34, innerD * 0.22, 0.16, 0.065, 0.095, '#f8fafc', '#dc2626', 'FARMACO', 'FEBBRE', '#991b1b', 0.06);
    makeMedBox(-innerW * 0.16, innerD * 0.2, 0.14, 0.072, 0.09, '#f8fafc', '#0284c7', 'OKI', 'DOLORE', '#0c4a6e', -0.05);
    makeMedBox(-innerW * 0.14, -innerD * 0.06, 0.15, 0.06, 0.1, '#fef9c3', '#16a34a', 'CEROTTI', 'STERILI', '#14532d', 0.04);
    makeMedBox(innerW * 0.03, innerD * 0.19, 0.15, 0.075, 0.095, '#f8fafc', '#7c3aed', 'SPRAY', 'NASALE', '#4c1d95', 0.02);
    makeMedBox(innerW * 0.04, -innerD * 0.1, 0.155, 0.068, 0.105, '#ecfdf5', '#059669', 'FERMENTI', 'PROBIOTICI', '#064e3b', -0.08);
    makeMedBox(innerW * 0.22, innerD * 0.2, 0.14, 0.058, 0.09, '#fff7ed', '#ea580c', 'VITAMINA C', 'ENERGIA', '#7c2d12', 0.07);

    // Amber syrup bottle & vitamin bottle
    const syrupMat = new THREE.MeshPhysicalMaterial({ color: 0x78350f, roughness: 0.18, transparent: true, opacity: 0.88 });
    const syrup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 14), syrupMat);
    syrup.position.set(innerW * 0.21, bottomY + 0.07, -innerD * 0.12);
    g.add(syrup);
    const syrupCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.022, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    syrupCap.position.set(innerW * 0.21, bottomY + 0.15, -innerD * 0.12);
    g.add(syrupCap);

    const vitBottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.11, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    vitBottle.position.set(innerW * 0.31, bottomY + 0.055, -innerD * 0.12);
    g.add(vitBottle);
    const vitCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.029, 0.029, 0.02, 14),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 })
    );
    vitCap.position.set(innerW * 0.31, bottomY + 0.118, -innerD * 0.12);
    g.add(vitCap);

    // Small thermometer case & silver blister pack
    const thermo = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.022, 0.038),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
    );
    thermo.position.set(innerW * 0.24, bottomY + 0.011, 0.03);
    thermo.rotation.y = 0.25;
    g.add(thermo);

    const blister = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.012, 0.055),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.8 })
    );
    blister.position.set(-innerW * 0.02, bottomY + 0.006, 0.04);
    blister.rotation.y = -0.35;
    g.add(blister);

    // Tissues box & batteries ("e altro")
    const tissueBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.095, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.65 })
    );
    tissueBox.position.set(innerW * 0.38, bottomY + 0.0475, innerD * 0.16);
    g.add(tissueBox);
    const tissueTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.03, 0.035),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 })
    );
    tissueTop.position.set(innerW * 0.38, bottomY + 0.105, innerD * 0.16);
    tissueTop.rotation.z = 0.14;
    g.add(tissueTop);
  } else {
    // Buste e bustine: shopper ripiegate, sacchetti spesa, bustine zip/gelo, buste di carta
    const addBagStack = (x: number, z: number, w: number, d: number, colors: number[], rotY = 0) => {
      let y = bottomY;
      for (let i = 0; i < colors.length; i++) {
        const th = 0.022 + (i % 2) * 0.008;
        const bagMat = new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.78 });
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, th, d), bagMat);
        b.position.set(x + (i % 2 === 0 ? 0.005 : -0.005), y + th / 2, z);
        b.rotation.y = rotY + (i % 2 === 0 ? 0.04 : -0.03);
        g.add(b);
        // Little folded handle loop accent on front edge
        const hLoop = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.28, 0.008, 0.026),
          bagMat
        );
        hLoop.position.set(b.position.x, y + th + 0.002, z + d / 2 - 0.014);
        hLoop.rotation.y = b.rotation.y;
        g.add(hLoop);
        y += th + 0.002;
      }
    };

    // Kraft paper shopping bags (buste di carta)
    addBagStack(-innerW * 0.32, -innerD * 0.04, 0.3, 0.24, [0xb48a5c, 0xc29b6f, 0xa4784d, 0xd4b48c], 0.03);
    // Reusable folded tote bags (shopper stoffa/plastica)
    addBagStack(0.0, innerD * 0.08, 0.26, 0.21, [0x1e3a8a, 0x15803d, 0xf8fafc, 0xd97706, 0xe2e8f0], -0.04);
    // Smaller plastic grocery & pastel pouches (bustine)
    addBagStack(innerW * 0.33, innerD * 0.14, 0.22, 0.18, [0xf1f5f9, 0xbae6fd, 0xfde68a, 0xfbcfe8, 0xffffff], 0.06);

    // Boxes of zip/freezer sachets (bustine gelo / zip)
    const zipTex = makeLabelTex('#eff6ff', '#2563eb', 'BUSTE ZIP', 'RICHIUDIBILI', '#1e3a8a', maxAnisotropy);
    const paneTex = makeLabelTex('#fef3c7', '#b45309', 'BUSTINE', 'ALIMENTARI', '#78350f', maxAnisotropy);
    const makeSachetBox = (x: number, z: number, tex: THREE.CanvasTexture, bandCol: number) => {
      const sideMat = new THREE.MeshStandardMaterial({ color: bandCol, roughness: 0.48 });
      const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.078, 0.095), [
        sideMat,
        sideMat,
        frontMat,
        sideMat,
        frontMat,
        sideMat,
      ]);
      m.position.set(x, bottomY + 0.039, z);
      g.add(m);
    };
    makeSachetBox(innerW * 0.29, -innerD * 0.2, zipTex, 0x2563eb);
    makeSachetBox(innerW * 0.04, -innerD * 0.22, paneTex, 0xd97706);

    // Rolled transparent freezer bags pack
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
    );
    roll.rotation.z = Math.PI / 2;
    roll.position.set(innerW * 0.32, bottomY + 0.032, -innerD * 0.03);
    g.add(roll);
  }

  return g;
}

// ============================================================================
// 5. PENSILI CASSETTONI SOPRA TV (moduli superiori chiusi)
// ============================================================================

export function buildTvWallUnitUpperContents3D(params: {
  side: 'sx' | 'dx';
  innerW: number;
  innerH: number;
  innerD: number;
  maxAnisotropy: number;
}): THREE.Group {
  const { side, innerW, innerD, maxAnisotropy } = params;
  const g = new THREE.Group();

  if (side === 'sx') {
    // Fabric storage box, photo albums, placemats & candle tin
    const bin = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.19, innerD * 0.72),
      new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 })
    );
    bin.position.set(-innerW * 0.26, 0.095, 0);
    g.add(bin);
    const binHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.016, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.45 })
    );
    binHandle.position.set(-innerW * 0.26, 0.12, innerD * 0.36 + 0.004);
    g.add(binHandle);

    // Stacked photo albums / manuals
    const albumColors = [0x1e293b, 0x7c2d12, 0x0f766e, 0xe7e5e4];
    for (let i = 0; i < albumColors.length; i++) {
      const alb = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.032, 0.18),
        new THREE.MeshStandardMaterial({ color: albumColors[i], roughness: 0.62 })
      );
      alb.position.set(innerW * 0.14, 0.016 + i * 0.034, 0.01);
      alb.rotation.y = (i % 2 === 0 ? 0.03 : -0.02);
      g.add(alb);
    }

    const tin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.095, 14),
      new THREE.MeshStandardMaterial({ color: 0xb8964c, roughness: 0.28, metalness: 0.72 })
    );
    tin.position.set(innerW * 0.38, 0.0475, 0.03);
    g.add(tin);
  } else {
    // Organizer box ("CAVI"), binders/folders, spare box
    const cableTex = makeLabelTex('#f1f5f9', '#334155', 'CAVI', 'ELETTRONICA', '#0f172a', maxAnisotropy);
    const cableSide = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48 });
    const cableFront = new THREE.MeshStandardMaterial({ map: cableTex, roughness: 0.42 });
    const cableBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, innerD * 0.7), [
      cableSide,
      cableSide,
      cableFront,
      cableSide,
      cableFront,
      cableSide,
    ]);
    cableBox.position.set(-innerW * 0.25, 0.09, 0);
    g.add(cableBox);

    // Folders / binders (raccoglitori)
    const fCols = [0x1d4ed8, 0x15803d, 0x991b1b, 0x475569];
    for (let i = 0; i < fCols.length; i++) {
      const folder = new THREE.Mesh(
        new THREE.BoxGeometry(0.046, 0.24, 0.2),
        new THREE.MeshStandardMaterial({ color: fCols[i], roughness: 0.56 })
      );
      folder.position.set(innerW * 0.06 + i * 0.056, 0.12, -0.01);
      g.add(folder);
    }

    const spareBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
    );
    spareBox.position.set(innerW * 0.36, 0.06, 0.01);
    g.add(spareBox);
  }

  return g;
}

// ============================================================================
// 6. LATO SINISTRO TV (lampada pigna bordeaux, vaso vetro, cornice corallo,
//    pumo bianco, pigna rossa, Alexa Echo Dot bianca, telecomando)
// ============================================================================

function makeBurgundyLinenTex(maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#5a1622');
    grad.addColorStop(0.55, '#8c2835');
    grad.addColorStop(0.88, '#b5464f');
    grad.addColorStop(1, '#4a121b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 220, 210, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30, 5, 10, 0.18)';
    for (let x = 0; x < w; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function makeEchoDotFabricTex(maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e8eaed';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d1d5db';
    for (let y = 0; y < h; y += 4) {
      for (let x = (y % 8 === 0 ? 0 : 2); x < w; x += 4) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeCoralPhotoTex(maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, w, h);
    // Warm indoor family group photo silhouette inside coral frame
    const bg = ctx.createLinearGradient(0, 14, 0, h - 14);
    bg.addColorStop(0, '#44403c');
    bg.addColorStop(1, '#1c1917');
    ctx.fillStyle = bg;
    ctx.fillRect(14, 14, w - 28, h - 28);

    // Subtle warm faces & red/dark clothes suggestion
    const people: Array<[number, number, string]> = [
      [38, 62, '#dc2626'],
      [64, 56, '#1e293b'],
      [88, 64, '#b91c1c'],
      [50, 96, '#d97706'],
      [78, 98, '#334155'],
    ];
    for (const [px, py, shirt] of people) {
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.ellipse(px, py + 24, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f1c29b';
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeRemoteTex(maxAniso: number): THREE.CanvasTexture {
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    const cols = ['#ef4444', '#22c55e', '#3b82f6', '#eab308', '#1e293b', '#94a3b8'];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = cols[(r * 3 + c) % cols.length];
        ctx.beginPath();
        ctx.arc(16 + c * 16, 22 + r * 20, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildSculptedPigna(
  colorHex: number,
  radiusScale: number,
  heightScale: number,
  rings: number,
  isLampBase: boolean
): THREE.Group {
  const g = new THREE.Group();
  const glazeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.14,
    metalness: 0.12,
  });

  // Pedestal foot
  const foot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055 * radiusScale, 0.08 * radiusScale, 0.048 * heightScale, 16),
    glazeMat
  );
  foot.position.y = 0.024 * heightScale;
  g.add(foot);

  // Inner core
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(
      (isLampBase ? 0.098 : 0.036) * radiusScale,
      0.068 * radiusScale,
      0.24 * heightScale,
      12
    ),
    glazeMat
  );
  core.position.y = 0.155 * heightScale;
  g.add(core);

  // Rings of glossy ceramic lobed pinecone scales
  for (let r = 0; r < rings; r++) {
    const t = r / Math.max(1, rings - 1);
    const y = (0.06 + t * 0.21) * heightScale;
    const ringR = isLampBase
      ? (0.082 + Math.sin(t * Math.PI) * 0.022) * radiusScale
      : (0.072 * (1 - t * 0.58)) * radiusScale;
    const count = isLampBase ? 9 : Math.max(5, Math.round(9 - t * 4));
    const lobeGeo = new THREE.SphereGeometry(0.026 * radiusScale, 8, 6);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (r % 2) * (Math.PI / count);
      const lobe = new THREE.Mesh(lobeGeo, glazeMat);
      lobe.scale.set(1.05, 1.32, 0.78);
      lobe.position.set(Math.cos(ang) * ringR, y, Math.sin(ang) * ringR);
      lobe.rotation.y = -ang + Math.PI / 2;
      lobe.rotation.x = -0.25;
      g.add(lobe);
    }
  }

  if (!isLampBase) {
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.02 * radiusScale, 0.04 * heightScale, 8),
      glazeMat
    );
    tip.position.y = 0.29 * heightScale;
    g.add(tip);
  }
  return g;
}

export function buildTvLeftPignaLamp3D(params: {
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}): THREE.Group {
  const { isSoftwareGl, maxAnisotropy } = params;
  const g = new THREE.Group();

  // Burgundy Sicilian ceramic pinecone (pigna) lamp with tall woven drum shade
  const pignaBase = buildSculptedPigna(0x6b1020, 1.18, 1.12, 5, true);
  g.add(pignaBase);

  const shadeTex = makeBurgundyLinenTex(maxAnisotropy);
  const shadeMat = new THREE.MeshStandardMaterial({
    map: shadeTex,
    roughness: 0.88,
    metalness: 0.02,
    emissive: 0x7c1d2a,
    emissiveIntensity: 0.62,
    side: THREE.DoubleSide,
  });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.172, 0.36, 28, 1, true), shadeMat);
  shade.position.set(0, 0.48, 0);
  shade.castShadow = !isSoftwareGl;
  g.add(shade);

  // Warm inner diffuser glow top ring inside shade
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.65 });
  const glowTop = new THREE.Mesh(new THREE.CircleGeometry(0.164, 24), glowMat);
  glowTop.rotation.x = -Math.PI / 2;
  glowTop.position.set(0, 0.64, 0);
  g.add(glowTop);

  // Subtle warm glow halo inside/above shade (avoids expensive extra dynamic PointLight pass)
  const warmHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd28a,
    transparent: true,
    opacity: isSoftwareGl ? 0.12 : 0.18,
    depthWrite: false,
  });
  const warmHalo = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), warmHaloMat);
  warmHalo.position.set(0, 0.56, -0.14);
  g.add(warmHalo);

  return g;
}

export function buildTvLeftAlexa3D(params: {
  lowboardD: number;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}): THREE.Group {
  const { lowboardD, isSoftwareGl, maxAnisotropy } = params;
  const g = new THREE.Group();

  // White Amazon Echo Dot (Alexa bianca) + power cord curving behind toward wall outlet
  const echoTex = makeEchoDotFabricTex(maxAnisotropy);
  const echoMat = new THREE.MeshStandardMaterial({
    map: echoTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const echoBaseMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  const echoRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });

  const echoSphere = new THREE.Mesh(new THREE.SphereGeometry(0.052, 18, 14), echoMat);
  echoSphere.scale.set(1, 0.89, 1);
  echoSphere.position.set(0, 0.044, 0);
  echoSphere.castShadow = !isSoftwareGl;
  g.add(echoSphere);

  const echoFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.008, 16), echoBaseMat);
  echoFoot.position.set(0, 0.004, 0);
  g.add(echoFoot);

  const echoRing = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.0022, 6, 20), echoRingMat);
  echoRing.rotation.x = Math.PI / 2;
  echoRing.position.set(0, 0.009, 0);
  g.add(echoRing);

  // Dark curving cable behind Alexa toward the wall outlet (Alexa sits at local z = -0.10 relative to lowboard)
  const backWallLocalZ = -lowboardD / 2 + 0.1;
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 0.018, -0.02),
    new THREE.Vector3(-0.04, 0.06, backWallLocalZ + 0.01),
    new THREE.Vector3(-0.12, 0.05, backWallLocalZ - 0.008),
  ]);
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 14, 0.0038, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 })
  );
  g.add(cord);

  return g;
}

export function buildTvLeftDecor3D(params: {
  lowboardW: number;
  lowboardD: number;
  lowboardTopY: number;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  includeLamp?: boolean;
  includeAlexa?: boolean;
}): THREE.Group {
  const {
    lowboardW,
    lowboardD,
    lowboardTopY,
    isSoftwareGl,
    maxAnisotropy,
    includeLamp = true,
    includeAlexa = true,
  } = params;
  const g = new THREE.Group();
  const leftEdgeX = -lowboardW / 2;

  // 1. Tall clear flared-base glass floor vase beside left end of lowboard
  const vasePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.078, 0),
    new THREE.Vector2(0.076, 0.016),
    new THREE.Vector2(0.056, 0.065),
    new THREE.Vector2(0.042, 0.16),
    new THREE.Vector2(0.036, 0.42),
    new THREE.Vector2(0.048, 0.56),
    new THREE.Vector2(0.044, 0.56),
    new THREE.Vector2(0.032, 0.42),
  ];
  const clearGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.06,
    metalness: 0.16,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
  });
  const floorVase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 20), clearGlassMat);
  floorVase.position.set(leftEdgeX - 0.105, 0.016, 0.02);
  g.add(floorVase);

  // 2. Burgundy Sicilian ceramic pinecone (pigna) lamp (optional when rendered as standalone furniture item)
  const lampX = leftEdgeX + 0.25;
  const lampZ = -0.055;
  if (includeLamp) {
    const lampGroup = buildTvLeftPignaLamp3D({ isSoftwareGl, maxAnisotropy });
    lampGroup.position.set(lampX, lowboardTopY, lampZ);
    g.add(lampGroup);
  }

  // 3. Red coral filigree photo frame leaning in front of lamp base
  const frameTex = makeCoralPhotoTex(maxAnisotropy);
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.32, metalness: 0.08 });
  const frameGroup = new THREE.Group();
  frameGroup.position.set(lampX + 0.055, lowboardTopY + 0.105, lampZ + 0.145);
  frameGroup.rotation.y = 0.32;
  frameGroup.rotation.x = -0.16;
  const framePlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.195, 0.012), [
    coralMat,
    coralMat,
    coralMat,
    coralMat,
    new THREE.MeshStandardMaterial({ map: frameTex, roughness: 0.36 }),
    coralMat,
  ]);
  frameGroup.add(framePlate);
  // Decorative red coral branch nubs around border
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const ny = -0.075 + (i % 4) * 0.052;
    const nub = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.028, 5), coralMat);
    nub.position.set(side * 0.078, ny, 0);
    nub.rotation.z = -side * (Math.PI * 0.42);
    frameGroup.add(nub);
  }
  g.add(frameGroup);

  // 4. Small hand-painted white Sicilian ceramic pumo ornament
  const pumoGroup = new THREE.Group();
  pumoGroup.position.set(lampX + 0.145, lowboardTopY, lampZ + 0.215);
  const pumoWhite = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.16, metalness: 0.05 });
  const pumoGreen = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.26 });
  const pumoRed = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.22 });
  const pumoBody = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), pumoWhite);
  pumoBody.scale.set(1.08, 0.92, 0.96);
  pumoBody.position.y = 0.048;
  pumoGroup.add(pumoBody);
  for (const ang of [-0.6, 0.8, 2.2]) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.052, 5), pumoGreen);
    leaf.position.set(Math.cos(ang) * 0.042, 0.042, Math.sin(ang) * 0.042);
    leaf.rotation.z = -Math.cos(ang) * 0.6;
    pumoGroup.add(leaf);
  }
  const pumoCrest = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), pumoRed);
  pumoCrest.position.set(0.01, 0.095, 0.012);
  pumoGroup.add(pumoCrest);
  g.add(pumoGroup);

  // 5. Glossy bright crimson-red Sicilian ceramic pigna (pinecone)
  const redPigna = buildSculptedPigna(0xc41224, 0.82, 0.64, 5, false);
  redPigna.position.set(lampX + 0.245, lowboardTopY, lampZ + 0.12);
  g.add(redPigna);

  // 6. White Amazon Echo Dot placed directly behind the red pinecone (optional when rendered as standalone furniture item)
  const alexaX = lampX + 0.245;
  const alexaZ = lampZ - 0.045;
  if (includeAlexa) {
    const alexaGroup = buildTvLeftAlexa3D({ lowboardD, isSoftwareGl, maxAnisotropy });
    alexaGroup.position.set(alexaX, lowboardTopY, alexaZ);
    g.add(alexaGroup);
  }

  // 7. Compact white mini remote control resting flat near the front edge of the lowboard
  const remoteTex = makeRemoteTex(maxAnisotropy);
  const remoteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 });
  const remote = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.011, 0.095), [
    remoteMat,
    remoteMat,
    new THREE.MeshStandardMaterial({ map: remoteTex, roughness: 0.3 }),
    remoteMat,
    remoteMat,
    remoteMat,
  ]);
  remote.position.set(lampX + 0.425, lowboardTopY + 0.0055, lampZ + 0.22);
  remote.rotation.y = -0.06;
  g.add(remote);

  return g;
}

// ============================================================================
// 7. CASSETTONI FINALI SUD CUCINA (alto: barattoli · basso: carta forno,
//    alluminio, pellicola e altre cose)
// ============================================================================

export function buildKitchenSouthDrawers3D(params: {
  mx: number;
  mw: number;
  D: number;
  floorY: number;
  plinthH: number;
  doorH: number;
  isDark: boolean;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  kWhiteMat: THREE.Material;
  kGolaMat: THREE.Material;
}): {
  carcassGroup: THREE.Group;
  topDrawerSlide: THREE.Group;
  botDrawerSlide: THREE.Group;
  topDrawerFront: THREE.Mesh;
  botDrawerFront: THREE.Mesh;
} {
  const { mx, mw, D, floorY, plinthH, doorH, isDark, isSoftwareGl, maxAnisotropy, kWhiteMat, kGolaMat } = params;
  const carcassGroup = new THREE.Group();
  const topDrawerSlide = new THREE.Group();
  const botDrawerSlide = new THREE.Group();

  const midGolaH = 0.018;
  const topDrawerH = (doorH - midGolaH - 0.004) * 0.45;
  const botDrawerH = doorH - midGolaH - 0.004 - topDrawerH;
  const topY = floorY + plinthH + botDrawerH + midGolaH + topDrawerH / 2;
  const botY = floorY + plinthH + botDrawerH / 2;

  const frontT = 0.02;
  const wallT = 0.018;
  const backT = 0.014;
  const bodyD = D - frontT;
  const carcaseCenterY = floorY + plinthH + doorH / 2;

  const innerMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x52525b : 0xe5e7eb,
    roughness: 0.52,
    metalness: 0.04,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x3f3f46 : 0xd4d4d8,
    roughness: 0.42,
    metalness: 0.14,
  });

  // Hollow carcass shell
  const back = new THREE.Mesh(new THREE.BoxGeometry(mw, doorH, backT), innerMat);
  back.position.set(mx, carcaseCenterY, -D / 2 + backT / 2);
  carcassGroup.add(back);
  for (const sx of [-1, 1] as const) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(wallT, doorH, bodyD), kWhiteMat);
    sw.position.set(mx + sx * (mw / 2 - wallT / 2), carcaseCenterY, -frontT / 2);
    sw.receiveShadow = true;
    carcassGroup.add(sw);
  }
  const midShelf = new THREE.Mesh(new THREE.BoxGeometry(mw - wallT * 2, 0.014, bodyD - backT), innerMat);
  midShelf.position.set(mx, floorY + plinthH + botDrawerH + midGolaH / 2, backT / 2 - frontT / 2);
  carcassGroup.add(midShelf);

  const midGola = new THREE.Mesh(new THREE.BoxGeometry(mw, midGolaH, 0.012), kGolaMat);
  midGola.position.set(mx, floorY + plinthH + botDrawerH + midGolaH / 2, D / 2 - 0.014);
  carcassGroup.add(midGola);

  // Build sliding drawer box helper
  const boxD = bodyD - backT - 0.03;
  const innerW = mw - wallT * 2 - 0.018;
  const boxCenterZ = D / 2 - frontT - boxD / 2;

  const buildDrawerBox = (target: THREE.Group, centerY: number, h: number) => {
    const boxH = Math.max(0.11, h - 0.07);
    const botFloorY = centerY - h / 2 + 0.025;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.014, boxD), innerMat);
    floor.position.set(mx, botFloorY + 0.007, boxCenterZ);
    floor.receiveShadow = true;
    target.add(floor);

    const dBack = new THREE.Mesh(new THREE.BoxGeometry(innerW, boxH, 0.014), sideMat);
    dBack.position.set(mx, botFloorY + boxH / 2, D / 2 - frontT - boxD + 0.007);
    target.add(dBack);

    for (const sx of [-1, 1] as const) {
      const dSide = new THREE.Mesh(new THREE.BoxGeometry(0.014, boxH, boxD), sideMat);
      dSide.position.set(mx + sx * (innerW / 2 - 0.007), botFloorY + boxH / 2, boxCenterZ);
      target.add(dSide);
    }
    return botFloorY + 0.014;
  };

  // TOP DRAWER: Front + BARATTOLI (glass & ceramic jars of pasta, rice, sugar, coffee, spices)
  const topDrawerFront = new THREE.Mesh(new THREE.BoxGeometry(mw, topDrawerH, frontT), kWhiteMat);
  topDrawerFront.position.set(mx, topY, D / 2 - frontT / 2);
  topDrawerFront.castShadow = !isSoftwareGl;
  topDrawerFront.receiveShadow = true;
  topDrawerSlide.add(topDrawerFront);
  const topFloorY = buildDrawerBox(topDrawerSlide, topY, topDrawerH);

  const jarGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.44,
  });
  const lidSteelMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 });
  const lidCorkMat = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.82 });

  const jarSpecs: Array<[number, number, number, number, number, boolean]> = [
    [-0.22, 0.12, 0.052, 0.165, 0xfef08a, true],  // Pasta / spaghetti
    [-0.08, 0.12, 0.048, 0.145, 0xf8fafc, true],  // Riso / zucchero
    [0.06, 0.12, 0.048, 0.155, 0x78350f, false],  // Caffè
    [0.2, 0.12, 0.045, 0.135, 0xd97706, true],    // Miele / biscotti
    [-0.2, -0.05, 0.046, 0.14, 0x16a34a, false],  // Legumi / lenticchie verdi
    [-0.06, -0.05, 0.044, 0.13, 0xdc2626, true],  // Spezie / paprika
    [0.08, -0.05, 0.044, 0.125, 0xeab308, false], // Curry / curcuma
    [0.21, -0.05, 0.042, 0.12, 0x94a3b8, true],   // Sale grosso
    [-0.14, -0.18, 0.036, 0.095, 0x15803d, false], // Origano
    [0.0, -0.18, 0.036, 0.095, 0x991b1b, false],   // Peperoncino
    [0.14, -0.18, 0.036, 0.095, 0x7c2d12, true],   // Cannella
  ];
  for (const [jx, jz, r, h, fillCol, useCork] of jarSpecs) {
    if (Math.abs(jx) + r > innerW / 2 - 0.015) continue;
    const fill = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.88, r * 0.88, h * 0.72, 12),
      new THREE.MeshStandardMaterial({ color: fillCol, roughness: 0.72 })
    );
    fill.position.set(mx + jx, topFloorY + h * 0.36, boxCenterZ + jz);
    topDrawerSlide.add(fill);

    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 14),
      jarGlassMat
    );
    jar.position.set(mx + jx, topFloorY + h / 2, boxCenterZ + jz);
    topDrawerSlide.add(jar);

    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.022, 14),
      useCork ? lidCorkMat : lidSteelMat
    );
    lid.position.set(mx + jx, topFloorY + h + 0.008, boxCenterZ + jz);
    topDrawerSlide.add(lid);
  }

  // BOTTOM DRAWER: Front + CARTA FORNO, CARTA ARGENTATA (ALLUMINIO), PELLICOLA & altre cose
  const botDrawerFront = new THREE.Mesh(new THREE.BoxGeometry(mw, botDrawerH, frontT), kWhiteMat);
  botDrawerFront.position.set(mx, botY, D / 2 - frontT / 2);
  botDrawerFront.castShadow = !isSoftwareGl;
  botDrawerFront.receiveShadow = true;
  botDrawerSlide.add(botDrawerFront);
  const botFloorY = buildDrawerBox(botDrawerSlide, botY, botDrawerH);

  const makeRollBox = (
    rz: number,
    len: number,
    bg: string,
    band: string,
    title: string,
    sub: string,
    textCol: string,
    boxCol: number
  ) => {
    const tex = makeLabelTex(bg, band, title, sub, textCol, maxAnisotropy);
    const sMat = new THREE.MeshStandardMaterial({ color: boxCol, roughness: 0.48 });
    const fMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(len, 0.056, 0.062), [
      sMat,
      sMat,
      fMat,
      sMat,
      fMat,
      sMat,
    ]);
    box.position.set(mx - 0.03, botFloorY + 0.028, boxCenterZ + rz);
    botDrawerSlide.add(box);
  };

  const rollLen = Math.min(0.42, innerW - 0.14);
  makeRollBox(0.145, rollLen, '#fef9c3', '#d97706', 'CARTA FORNO', 'ANTIADERENTE', '#78350f', 0xd97706);
  makeRollBox(0.065, rollLen, '#f1f5f9', '#475569', 'ALLUMINIO', 'CARTA ARGENTATA', '#1e293b', 0x64748b);
  makeRollBox(-0.015, rollLen, '#ecfeff', '#0284c7', 'PELLICOLA', 'TRASPARENTE', '#0c4a6e', 0x0284c7);

  // Additional kitchen supplies ("e altre cose"): freezer bags box, sponges, foil tray, kitchen roll
  const zipTex = makeLabelTex('#eff6ff', '#1d4ed8', 'SACCHETTI', 'GELO', '#1e3a8a', maxAnisotropy);
  const zipBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.062, 0.095), [
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.48 }),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.48 }),
    new THREE.MeshStandardMaterial({ map: zipTex, roughness: 0.42 }),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.48 }),
    new THREE.MeshStandardMaterial({ map: zipTex, roughness: 0.42 }),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.48 }),
  ]);
  zipBox.position.set(mx - 0.12, botFloorY + 0.031, boxCenterZ - 0.125);
  botDrawerSlide.add(zipBox);

  // Baking tray liners / foil pan stack
  const foilPan = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.048, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.28, metalness: 0.82 })
  );
  foilPan.position.set(mx + 0.14, botFloorY + 0.024, boxCenterZ - 0.12);
  botDrawerSlide.add(foilPan);

  // Yellow & green sponge pack + silicone mat roll
  const sponge = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.042, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.92 })
  );
  sponge.position.set(mx + 0.22, botFloorY + 0.021, boxCenterZ + 0.065);
  botDrawerSlide.add(sponge);
  const spongePad = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.01, 0.075),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.95 })
  );
  spongePad.position.set(mx + 0.22, botFloorY + 0.047, boxCenterZ + 0.065);
  botDrawerSlide.add(spongePad);

  return {
    carcassGroup,
    topDrawerSlide,
    botDrawerSlide,
    topDrawerFront,
    botDrawerFront,
  };
}
