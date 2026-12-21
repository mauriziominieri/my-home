import * as THREE from 'three';

function createCheckeredTowelTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#faf8f5';
    ctx.fillRect(0, 0, size, size);
    const step = 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const rx = (x / step) % 2 === 0;
        const ry = (y / step) % 2 === 0;
        if (rx && ry) {
          ctx.fillStyle = '#a3262e';
          ctx.fillRect(x, y, step, step);
        } else if (rx || ry) {
          ctx.fillStyle = 'rgba(182, 58, 66, 0.48)';
          ctx.fillRect(x, y, step, step);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createKitchenRulesTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1f1d1b';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = 'rgba(229, 224, 214, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 176);
    ctx.fillStyle = '#ece6dc';
    ctx.font = 'italic bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kitchen Rules', 128, 46);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = 'rgba(236, 230, 220, 0.78)';
    ctx.fillText('Cook with love', 128, 82);
    ctx.fillText('Laugh often', 128, 108);
    ctx.fillText('Eat together', 128, 134);
    ctx.fillText('Enjoy every moment', 128, 160);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createCanisterBandTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8f5f0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#9f2a30';
    ctx.fillRect(0, 14, 128, 8);
    ctx.fillRect(0, 106, 128, 8);
    for (let x = 16; x < 128; x += 32) {
      ctx.beginPath();
      ctx.arc(x, 64, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#b4353c';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, 64, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#f8f5f0';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 16, 42, 4, 0, Math.PI * 2);
      ctx.arc(x + 16, 86, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(163, 42, 48, 0.72)';
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createVentGrilleTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 192, 96);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 188, 92);
    ctx.fillStyle = '#475569';
    for (let y = 14; y <= 76; y += 9) {
      ctx.fillRect(14, y, 164, 4);
    }
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(93, 10, 6, 76);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function buildMiniHouseMesh(
  w: number,
  h: number,
  d: number,
  wallColor: number,
  roofColor: number,
  winColor: number
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h * 0.66, d),
    new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.55 })
  );
  body.position.y = h * 0.33;
  g.add(body);

  const roofH = h * 0.36;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-w * 0.56, 0);
  roofShape.lineTo(w * 0.56, 0);
  roofShape.lineTo(0, roofH);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d * 1.08, bevelEnabled: false });
  roofGeo.translate(0, 0, -d * 0.54);
  const roof = new THREE.Mesh(
    roofGeo,
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.58 })
  );
  roof.position.y = h * 0.65;
  g.add(roof);

  const winMat = new THREE.MeshStandardMaterial({ color: winColor, roughness: 0.4 });
  for (const wx of [-w * 0.22, w * 0.22]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.18, h * 0.14, 0.004), winMat);
    win.position.set(wx, h * 0.44, d / 2 + 0.001);
    g.add(win);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, h * 0.22, 0.004), winMat);
  door.position.set(0, h * 0.11, d / 2 + 0.001);
  g.add(door);
  return g;
}

function buildTrailingPlantGroup(
  potColor: number,
  leafColors: number[],
  potRadius: number,
  potHeight: number,
  cascadeCount: number,
  cascadeLen: number
): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.68 });
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(potRadius, potRadius * 0.78, potHeight, 12),
    potMat
  );
  pot.position.y = potHeight / 2;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(potRadius * 0.9, potRadius * 0.9, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: 0x2e2118, roughness: 0.95 })
  );
  soil.position.y = potHeight - 0.004;
  g.add(soil);

  const leafMats = leafColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.02 })
  );

  // Crown foliage
  const crownClusters = 9;
  for (let i = 0; i < crownClusters; i++) {
    const angle = (i / crownClusters) * Math.PI * 2;
    const rad = potRadius * (0.25 + (i % 3) * 0.32);
    const r = potRadius * (0.38 + (i % 2) * 0.14);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), leafMats[i % leafMats.length]);
    leaf.position.set(Math.cos(angle) * rad, potHeight + r * 0.6, Math.sin(angle) * rad);
    leaf.scale.set(1.2, 0.78, 1.0);
    g.add(leaf);
  }

  // Trailing cascading clusters down the front (+Z) and slightly sideways
  for (let c = 0; c < cascadeCount; c++) {
    const spread = cascadeCount > 1 ? (c / (cascadeCount - 1) - 0.5) * potRadius * 2.2 : 0;
    const steps = 4 + (c % 2);
    const vineLen = cascadeLen * (0.72 + ((c * 37) % 10) * 0.035);
    for (let s = 0; s < steps; s++) {
      const t = (s + 1) / steps;
      const r = potRadius * (0.34 - t * 0.11);
      const leaf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(Math.max(0.018, r), 0),
        leafMats[(c + s) % leafMats.length]
      );
      leaf.position.set(
        spread + Math.sin(s * 1.9 + c) * 0.016,
        potHeight * 0.85 - t * vineLen,
        potRadius * 0.85 + Math.cos(s * 1.4) * 0.018 + (1 - t) * 0.016
      );
      leaf.scale.set(1.15, 0.9, 0.75);
      g.add(leaf);
    }
  }
  return g;
}

export function populateParetinaDecor3D(params: {
  shelfSub: THREE.Group;
  W: number;
  D: number;
  H: number;
  shelfT: number;
  maxAnisotropy: number;
}): void {
  const { shelfSub, W, D, H, shelfT, maxAnisotropy } = params;
  const decor = new THREE.Group();
  shelfSub.add(decor);

  const ceramicWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.28 });
  const ceramicRedMat = new THREE.MeshStandardMaterial({
    color: 0xa11e27,
    roughness: 0.24,
    metalness: 0.06,
  });
  const woodLightMat = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.65 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.68 });
  const canisterTex = createCanisterBandTexture(maxAnisotropy);
  const canisterMat = new THREE.MeshStandardMaterial({ map: canisterTex, roughness: 0.3 });

  const s1Y = H * 0.23 + shelfT / 2;
  const s2Y = H * 0.51 + shelfT / 2;
  const s3Y = H * 0.78 + shelfT / 2;
  const topY = H;
  const midZ = 0.008;

  // --- TOP CAP ---
  const ivy = buildTrailingPlantGroup(
    0x27272a,
    [0x1d3b20, 0x264b27, 0x162d18],
    0.058,
    0.095,
    5,
    0.34
  );
  ivy.position.set(-W * 0.34, topY, 0.025);
  decor.add(ivy);

  // 3 small white ceramic bird figurines on the right side
  for (let i = 0; i < 3; i++) {
    const bird = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), ceramicWhiteMat);
    body.scale.set(0.9, 1.05, 1.25);
    body.position.y = 0.025;
    bird.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), ceramicWhiteMat);
    head.position.set(0, 0.052, 0.012);
    bird.add(head);
    bird.position.set(W * 0.08 + i * 0.068, topY, 0.015);
    decor.add(bird);
  }

  // --- SHELF 3 (top open shelf) ---
  // White ceramic donut vase
  const donut = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.019, 10, 20), ceramicWhiteMat);
  donut.position.set(-W * 0.20, s3Y + 0.06, midZ);
  decor.add(donut);
  const donutNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.026, 12), ceramicWhiteMat);
  donutNeck.position.set(-W * 0.20, s3Y + 0.112, midZ);
  decor.add(donutNeck);

  // White double-gourd / hourglass vase
  const gourdBot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), ceramicWhiteMat);
  gourdBot.scale.set(1, 0.92, 1);
  gourdBot.position.set(-W * 0.01, s3Y + 0.033, midZ);
  decor.add(gourdBot);
  const gourdTop = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), ceramicWhiteMat);
  gourdTop.position.set(-W * 0.01, s3Y + 0.078, midZ);
  decor.add(gourdTop);
  const gourdNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.026, 10), ceramicWhiteMat);
  gourdNeck.position.set(-W * 0.01, s3Y + 0.112, midZ);
  decor.add(gourdNeck);

  // Red stacked bowls/cups on the south end
  for (let bi = 0; bi < 3; bi++) {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042 + bi * 0.004, 0.031 + bi * 0.003, 0.036, 14),
      ceramicRedMat
    );
    bowl.position.set(W * 0.26, s3Y + 0.018 + bi * 0.028, midZ);
    decor.add(bowl);
  }

  // --- SHELF 2 (middle open shelf) ---
  const miniHouse = buildMiniHouseMesh(0.092, 0.11, 0.056, 0xf6f3ee, 0xeae5dc, 0x2f2a27);
  miniHouse.position.set(-W * 0.28, s2Y, midZ);
  decor.add(miniHouse);

  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.076, 12), ceramicRedMat);
  candle.position.set(-W * 0.04, s2Y + 0.038, -0.005);
  decor.add(candle);

  // White ceramic coral sculpture
  const coral = new THREE.Group();
  const coralBase = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.03, 10), ceramicWhiteMat);
  coralBase.position.y = 0.015;
  coral.add(coralBase);
  for (const [ang, len] of [
    [-0.65, 0.075],
    [-0.22, 0.095],
    [0.2, 0.09],
    [0.62, 0.072],
  ] as const) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, len, 8), ceramicWhiteMat);
    br.rotation.z = ang;
    br.position.set(-Math.sin(ang) * (len * 0.48), 0.026 + Math.cos(ang) * (len * 0.45), 0);
    coral.add(br);
  }
  coral.position.set(W * 0.075, s2Y, midZ);
  decor.add(coral);

  // White ceramic perforated lantern
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.105, 14), ceramicWhiteMat);
  lantern.position.set(W * 0.30, s2Y + 0.0525, midZ);
  decor.add(lantern);

  // --- SHELF 1 (lower open shelf) ---
  // Small wooden stacked spice bowls on left
  for (let wi = 0; wi < 3; wi++) {
    const wb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.022, 0.032, 12),
      wi % 2 === 0 ? woodDarkMat : woodLightMat
    );
    wb.position.set(-W * 0.34, s1Y + 0.016 + wi * 0.028, midZ);
    decor.add(wb);
  }

  // 4 white ceramic canisters with red floral pattern
  for (let ci = 0; ci < 4; ci++) {
    const cx = -0.17 + ci * 0.128;
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.118, 16), canisterMat);
    jar.position.set(cx, s1Y + 0.059, midZ);
    decor.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.046, 0.018, 16), ceramicWhiteMat);
    lid.position.set(cx, s1Y + 0.127, midZ);
    decor.add(lid);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), ceramicRedMat);
    knob.position.set(cx, s1Y + 0.143, midZ);
    decor.add(knob);
  }

  // --- COUNTERTOP LEVEL (inside paretina base, y = 0) ---
  // "Kitchen Rules" chalkboard plaque leaning at back right
  const rulesTex = createKitchenRulesTexture(maxAnisotropy);
  const rulesPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.18, 0.008),
    new THREE.MeshStandardMaterial({ map: rulesTex, roughness: 0.72 })
  );
  rulesPlaque.position.set(W * 0.17, 0.095, -D / 2 + 0.032);
  rulesPlaque.rotation.x = -0.12;
  decor.add(rulesPlaque);

  // Two rows of small glass spice jars
  const spiceColors = [0xb45309, 0xca8a04, 0x92400e, 0x4d7c0f, 0xd97706, 0xa16207];
  const spiceCapMat = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.6 });
  for (let row = 0; row < 2; row++) {
    for (let j = 0; j < 6; j++) {
      const jx = -0.05 + j * 0.052;
      const jz = -0.01 + row * 0.046;
      const jh = row === 0 ? 0.095 : 0.072;
      const jar = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, jh, 0.034),
        new THREE.MeshStandardMaterial({
          color: spiceColors[(j + row * 2) % spiceColors.length],
          roughness: 0.25,
          transparent: true,
          opacity: 0.9,
        })
      );
      jar.position.set(jx, jh / 2, jz);
      decor.add(jar);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10), spiceCapMat);
      cap.position.set(jx, jh + 0.006, jz);
      decor.add(cap);
    }
  }

  // Cream ceramic pitcher/jug
  const jugMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.42 });
  const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.145, 14), jugMat);
  jug.position.set(-W * 0.24, 0.0725, 0.018);
  decor.add(jug);

  // Small leaning chopping board on far north corner
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.19, 0.115),
    new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.72 })
  );
  board.position.set(-W * 0.36, 0.095, 0.005);
  board.rotation.z = 0.08;
  decor.add(board);
}

export function buildKitchenEastDecor3D(params: {
  kitchenSub: THREE.Group;
  W: number;
  D: number;
  H: number;
  hoodCenterX: number;
  hoodW: number;
  hoodD: number;
  hoodTopY: number;
  rpCenterX: number;
  rightPensileW: number;
  rpD: number;
  rpTopY: number;
  sinkX: number;
  sinkW: number;
  splashThick: number;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
}): void {
  const {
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
    maxAnisotropy,
    isSoftwareGl,
  } = params;

  const decor = new THREE.Group();
  kitchenSub.add(decor);

  const whitePlateMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f2, roughness: 0.26 });
  const redGlossMat = new THREE.MeshStandardMaterial({
    color: 0xa3141d,
    roughness: 0.18,
    metalness: 0.12,
  });
  const amberGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    roughness: 0.2,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.38,
    metalness: 0.65,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.25,
    metalness: 0.85,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8f5d38, roughness: 0.64 });

  // 1. White square junction box above Pensile Cappa
  const junctionBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.008), whitePlateMat);
  junctionBox.position.set(hoodCenterX - hoodW * 0.26, hoodTopY + 0.19, -D / 2 + 0.004);
  decor.add(junctionBox);

  // 2. White rectangular VMC air vent grille high above Pensile Sud
  const ventTex = createVentGrilleTexture(maxAnisotropy);
  const vent = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.105, 0.01),
    new THREE.MeshStandardMaterial({ map: ventTex, roughness: 0.4 })
  );
  vent.position.set(rpCenterX + rightPensileW * 0.22, rpTopY + 0.26, -D / 2 + 0.005);
  decor.add(vent);

  // 3. Above Pensile Cappa: large glossy red ribbed ceramic vase + 2 small amber jars
  const vasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.095, 0.055),
    new THREE.Vector2(0.088, 0.082),
    new THREE.Vector2(0.098, 0.115),
    new THREE.Vector2(0.086, 0.145),
    new THREE.Vector2(0.092, 0.175),
    new THREE.Vector2(0.068, 0.215),
    new THREE.Vector2(0.044, 0.238),
    new THREE.Vector2(0.048, 0.252),
  ];
  const redVase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 20), redGlossMat);
  redVase.position.set(hoodCenterX + 0.03, hoodTopY, -D / 2 + hoodD * 0.46);
  redVase.castShadow = !isSoftwareGl;
  decor.add(redVase);

  for (const offset of [-0.155, 0.215]) {
    const amberJar = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), amberGlassMat);
    amberJar.scale.set(1, 0.9, 1);
    amberJar.position.set(hoodCenterX + offset, hoodTopY + 0.032, -D / 2 + hoodD * 0.5);
    decor.add(amberJar);
    const jarNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.022, 10), amberGlassMat);
    jarNeck.position.set(hoodCenterX + offset, hoodTopY + 0.066, -D / 2 + hoodD * 0.5);
    decor.add(jarNeck);
  }

  // 4. Above Pensile Sud: decorative red & white mini-houses + trailing green plant
  const housesBaseX = rpCenterX - rightPensileW * 0.34;
  for (let hi = 0; hi < 3; hi++) {
    const isTall = hi === 1;
    const hMesh = buildMiniHouseMesh(
      0.086,
      isTall ? 0.175 : 0.142,
      0.068,
      hi % 2 === 0 ? 0x9e2329 : 0xf4efe9,
      hi % 2 === 0 ? 0x7f1d1d : 0xa3262e,
      0xf8f6f2
    );
    hMesh.position.set(housesBaseX + hi * 0.095, rpTopY, -D / 2 + rpD * 0.52);
    decor.add(hMesh);
  }
  const southPlant = buildTrailingPlantGroup(
    0x3f2e24,
    [0x244225, 0x355c31, 0x1a301b],
    0.055,
    0.09,
    4,
    0.26
  );
  southPlant.position.set(rpCenterX + rightPensileW * 0.22, rpTopY, -D / 2 + rpD * 0.55);
  decor.add(southPlant);

  // 5. Frying pan (padella) north of induction cooktop
  const panX = hoodCenterX - hoodW * 0.52;
  const panZ = 0.07;
  const panOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.118, 0.048, 22),
    darkMetalMat
  );
  panOuter.position.set(panX, H + 0.024, panZ);
  panOuter.castShadow = !isSoftwareGl;
  decor.add(panOuter);
  const panInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.108, 0.006, 20),
    new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.5, metalness: 0.4 })
  );
  panInner.position.set(panX, H + 0.046, panZ);
  decor.add(panInner);
  const panHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.016, 0.165),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 })
  );
  panHandle.position.set(panX + 0.145, H + 0.042, panZ + 0.085);
  panHandle.rotation.y = 0.72;
  decor.add(panHandle);

  // Wooden tree trivet (sottopentola legno) behind pan
  const trivetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.018, 12), woodMat);
  trivetBase.position.set(hoodCenterX - hoodW * 0.62, H + 0.009, -D / 2 + 0.12);
  decor.add(trivetBase);
  const trivetPost = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.155, 8), woodMat);
  trivetPost.position.set(hoodCenterX - hoodW * 0.62, H + 0.086, -D / 2 + 0.12);
  decor.add(trivetPost);
  for (let ti = 0; ti < 3; ti++) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.045 - ti * 0.008, 0.055 - ti * 0.009, 0.016, 12), woodMat);
    disc.position.set(hoodCenterX - hoodW * 0.62, H + 0.045 + ti * 0.036, -D / 2 + 0.12);
    decor.add(disc);
  }

  // 6. Wooden mug tree (portatazze) with burgundy & white mugs at north front edge
  const mugTreeX = -W / 2 + 0.14;
  const mugTreeZ = D / 2 - 0.11;
  const mtBase = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.018, 14), woodMat);
  mtBase.position.set(mugTreeX, H + 0.009, mugTreeZ);
  decor.add(mtBase);
  const mtPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 10), woodMat);
  mtPole.position.set(mugTreeX, H + 0.18, mugTreeZ);
  decor.add(mtPole);
  const mugMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.28 });
  for (let mi = 0; mi < 4; mi++) {
    const ang = (mi / 4) * Math.PI * 2 + 0.4;
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.078, 12), mugMat);
    mug.position.set(
      mugTreeX + Math.cos(ang) * 0.068,
      H + 0.115 + (mi % 2) * 0.12,
      mugTreeZ + Math.sin(ang) * 0.068
    );
    mug.rotation.z = Math.cos(ang) * 0.45;
    mug.rotation.x = -Math.sin(ang) * 0.45;
    decor.add(mug);
  }

  // 7. Utensil carousel (portamestoli) + red spoon rest between induction hob & sink
  const utX = hoodCenterX + hoodW * 0.56;
  const utZ = -D / 2 + 0.14;
  const utBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.022, 16), darkMetalMat);
  utBase.position.set(utX, H + 0.011, utZ);
  decor.add(utBase);
  const utPole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.31, 10), darkMetalMat);
  utPole.position.set(utX, H + 0.165, utZ);
  decor.add(utPole);
  for (let ui = 0; ui < 4; ui++) {
    const ang = (ui / 4) * Math.PI * 2 + 0.3;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.26, 8), steelMat);
    stem.position.set(utX + Math.cos(ang) * 0.042, H + 0.165, utZ + Math.sin(ang) * 0.042);
    decor.add(stem);
    const spoonHead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), steelMat);
    spoonHead.scale.set(1, 0.42, 1.3);
    spoonHead.position.set(utX + Math.cos(ang) * 0.045, H + 0.055, utZ + Math.sin(ang) * 0.045);
    decor.add(spoonHead);
  }
  const spoonRest = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.012, 12), redGlossMat);
  spoonRest.scale.set(1, 1, 1.4);
  spoonRest.position.set(utX - 0.03, H + 0.006, utZ + 0.12);
  decor.add(spoonRest);

  // 8. Sink accessories: red pump soap bottle, pink cloth on tap, black roll-up dish drainer + white plate
  const soapBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.125, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, transparent: true, opacity: 0.9 })
  );
  soapBody.position.set(sinkX - sinkW * 0.54, H + 0.0625, -D / 2 + 0.11);
  decor.add(soapBody);
  const soapPump = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.035, 8), ceramicWhiteMat);
  soapPump.position.set(sinkX - sinkW * 0.54, H + 0.14, -D / 2 + 0.11);
  decor.add(soapPump);

  // Pink sponge/cloth draped over mixer tap
  const pinkCloth = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.055, 0.026),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.88 })
  );
  pinkCloth.position.set(sinkX + 0.012, H + 0.245, -D / 2 + 0.145);
  pinkCloth.rotation.z = 0.18;
  decor.add(pinkCloth);

  // Roll-up dish drainer across right (south) basin + white plate
  const drainerX = sinkX + sinkW * 0.23;
  const drainerGroup = new THREE.Group();
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45, metalness: 0.5 });
  for (let ri = 0; ri < 9; ri++) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.36, 8), rodMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(-0.14 + ri * 0.035, H + 0.018, 0.01);
    drainerGroup.add(rod);
  }
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.088, 0.018, 22), ceramicWhiteMat);
  plate.position.set(0, H + 0.03, 0.01);
  drainerGroup.add(plate);
  drainerGroup.position.x = drainerX;
  decor.add(drainerGroup);

  // 9. Tray with red apples, small potted plant & tiny figurine (south of sink)
  const trayX = rpCenterX - rightPensileW * 0.55;
  const trayZ = -D / 2 + splashThick + 0.15;
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.102, 0.014, 18), darkMetalMat);
  tray.position.set(trayX, H + 0.007, trayZ);
  decor.add(tray);
  for (const [ax, az] of [
    [-0.038, 0.015],
    [0.036, -0.02],
    [0.01, 0.042],
  ] as const) {
    const apple = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), redGlossMat);
    apple.scale.set(1, 0.9, 1);
    apple.position.set(trayX + ax, H + 0.04, trayZ + az);
    decor.add(apple);
  }

  const counterPlant = buildTrailingPlantGroup(
    0x6d2228,
    [0x2f5e32, 0x457c3f, 0x224824],
    0.052,
    0.095,
    0,
    0
  );
  counterPlant.position.set(rpCenterX - rightPensileW * 0.28, H, -D / 2 + splashThick + 0.14);
  decor.add(counterPlant);

  const miniFig = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.65 })
  );
  miniFig.scale.set(0.9, 1.35, 0.9);
  miniFig.position.set(rpCenterX - rightPensileW * 0.14, H + 0.032, -D / 2 + splashThick + 0.24);
  decor.add(miniFig);

  // 10. Mini-oven detail trim + white ceramic boat bowl on top of mini-oven
  const ovenX = W / 2 - 0.26;
  const ovenZ = -D / 2 + 0.18;
  const ovenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.426, 0.016, 0.008), steelMat);
  ovenFrame.position.set(ovenX, H + 0.228, ovenZ + 0.15);
  decor.add(ovenFrame);
  for (const ky of [0.08, 0.145]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 12), steelMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(ovenX + 0.165, H + ky, ovenZ + 0.155);
    decor.add(knob);
  }
  const boatBowl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), ceramicWhiteMat);
  boatBowl.scale.set(1.45, 0.62, 0.88);
  boatBowl.position.set(ovenX, H + 0.295, ovenZ);
  decor.add(boatBowl);

  // Small red tool near south-front edge
  const redTool = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.036), redGlossMat);
  redTool.position.set(W / 2 - 0.20, H + 0.007, 0.15);
  redTool.rotation.y = -0.15;
  decor.add(redTool);

  // 11. Checkered red-and-white dish towel hanging on top sink drawer front
  const towelTex = createCheckeredTowelTexture(maxAnisotropy);
  const towelMat = new THREE.MeshStandardMaterial({
    map: towelTex,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const sinkTowel = buildDishTowelMesh(towelMat);
  sinkTowel.position.set(sinkX + 0.06, H - 0.062, D / 2 + 0.006);
  decor.add(sinkTowel);
}

export function buildDishTowelMesh(mat?: THREE.Material, maxAniso = 4): THREE.Group {
  const towelMat =
    mat ??
    new THREE.MeshStandardMaterial({
      map: createCheckeredTowelTexture(maxAniso),
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
  const g = new THREE.Group();
  const topFold = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.016, 0.028), towelMat);
  topFold.position.set(0, 0, -0.01);
  g.add(topFold);
  const frontDrape = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.185, 0.009), towelMat);
  frontDrape.position.set(0, -0.095, 0.004);
  frontDrape.rotation.x = 0.03;
  g.add(frontDrape);
  return g;
}

export function buildKitchenWindowBoxes3D(params: {
  kitchenWindowGroup: THREE.Group;
  winBottomY: number;
  winCutW: number;
  extWallT: number;
  outerN: number;
  innerN: number;
  pane1: number;
  center1: number;
  center2: number;
  pane2: number;
}): void {
  const { kitchenWindowGroup, winBottomY, winCutW, extWallT, outerN, innerN, pane1, center1, center2, pane2 } = params;
  const boxZ = -Math.min(extWallT * 0.56, 0.145);
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x704225, roughness: 0.78 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f5f2e, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x457a3c, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x234a24, roughness: 0.82 }),
  ];

  const paneSpecs = [
    {
      cx: -winCutW / 2 + outerN + innerN + pane1 / 2,
      w: Math.max(0.28, pane1 * 0.92),
    },
    {
      cx: -winCutW / 2 + outerN + innerN + pane1 + center1 + center2 + pane2 / 2,
      w: Math.max(0.28, pane2 * 0.92),
    },
  ];

  for (let pi = 0; pi < paneSpecs.length; pi++) {
    const { cx, w } = paneSpecs[pi];
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.11, 0.11), boxMat);
    box.position.set(cx, winBottomY + 0.055, boxZ);
    kitchenWindowGroup.add(box);

    const count = 9;
    for (let li = 0; li < count; li++) {
      const fx = cx - w * 0.42 + (li / (count - 1)) * w * 0.84;
      const r = 0.048 + ((li * 17 + pi * 7) % 5) * 0.008;
      const leaf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 0),
        leafMats[(li + pi) % leafMats.length]
      );
      leaf.position.set(fx, winBottomY + 0.135 + (li % 3) * 0.024, boxZ + ((li % 2) - 0.5) * 0.026);
      leaf.scale.set(1.1, 0.9, 1.0);
      kitchenWindowGroup.add(leaf);
    }
  }
}
