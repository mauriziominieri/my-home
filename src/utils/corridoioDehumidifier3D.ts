import * as THREE from 'three';

export interface DehumidifierGrilleBuildParams {
  width: number; // span along Z (wall width)
  height: number; // span along Y
  depth: number; // span along X (protrusion into corridor +X)
  isDark: boolean;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}

export interface DehumidifierGrilleBuildResult {
  group: THREE.Group;
  grillePivot: THREE.Group;
  filterSlideGroup: THREE.Group;
  clickMeshes: THREE.Mesh[];
  highlightMats: THREE.LineBasicMaterial[];
}

function makeCoilFinsTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, w, h);

    // Dense vertical aluminum heat-exchanger fins
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? '#cbd5e1' : '#64748b';
      ctx.fillRect(x, 0, 2, h);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 2, 0, 2, h);
    }

    // Horizontal staggered copper tube shadows
    ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
    for (const ry of [28, 62, 96, 130, 164]) {
      ctx.fillRect(0, ry - 4, w, 8);
    }

    // Subtle metallic horizontal sheen
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.18)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    grad.addColorStop(1, 'rgba(15,23,42,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeFilterMeshTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(0, 0, w, h);

    // Diagonal pleated synthetic dust filter ribs
    const step = 16;
    for (let i = 0; i < w; i += step) {
      const g = ctx.createLinearGradient(i, 0, i + step, 0);
      g.addColorStop(0, '#93c5fd');
      g.addColorStop(0.45, '#eff6ff');
      g.addColorStop(0.55, '#eff6ff');
      g.addColorStop(1, '#60a5fa');
      ctx.fillStyle = g;
      ctx.fillRect(i, 0, step + 0.5, h);
    }

    // Fine honeycomb mesh overlay
    ctx.strokeStyle = 'rgba(30, 64, 175, 0.25)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < h; y += 10) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Crisp corner label badge
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(10, 10, 74, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FILTRO ARIA', 47, 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeDehumidControlTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 160;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(12, 14, 96, 48);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, 14, 96, 48);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('DEUMID', 20, 32);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('UR 52%', 20, 52);

    // Static indicator LEDs
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(130, 28, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillText('ON', 124, 46);

    // Bottom screw terminal row
    for (let i = 0; i < 5; i++) {
      const tx = 16 + i * 26;
      ctx.fillStyle = i < 2 ? '#16a34a' : '#64748b';
      ctx.fillRect(tx, 74, 18, 22);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(tx + 9, 85, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Animates the hinged dehumidifier wall grille swinging outward (+X) and down,
 * while gently pulling the washable filter cassette slightly forward so both
 * filter and internal coil/condensate hardware stay clearly visible.
 */
export function applyDehumidifierGrilleAnimation(
  grillePivot: THREE.Group | null,
  filterSlideGroup: THREE.Group | null,
  rawRatio: number
): void {
  const r = Math.max(0, Math.min(1, rawRatio));
  const eased = r * r * (3 - 2 * r);
  if (grillePivot) {
    // Rotate around +Z negative -> top edge (+Y) swings outward (+X) and downward
    grillePivot.rotation.z = -eased * (Math.PI * 0.56);
  }
  if (filterSlideGroup) {
    // Slide washable filter frame gently rightward/forward to expose coil behind it
    filterSlideGroup.position.x = eased * 0.012;
    filterSlideGroup.position.z = eased * 0.14;
  }
}

/**
 * Builds the recessed white louvered dehumidifier service grille (`grata deumidificatore`)
 * on the West wall of Corridoio beyond Porta Roberta (+X facing into the hallway).
 */
export function buildCorridoioDehumidifierGrille(
  params: DehumidifierGrilleBuildParams
): DehumidifierGrilleBuildResult {
  const { width, height, depth, isSoftwareGl, maxAnisotropy } = params;

  const group = new THREE.Group();
  const clickMeshes: THREE.Mesh[] = [];
  const highlightMats: THREE.LineBasicMaterial[] = [];

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.38,
    metalness: 0.06,
  });
  const slatMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.34,
    metalness: 0.04,
  });
  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x161c24,
    roughness: 0.92,
    metalness: 0.06,
  });
  const galvMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.55,
    metalness: 0.62,
  });
  const alumMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.32,
    metalness: 0.78,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb86f42,
    roughness: 0.3,
    metalness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c38,
    roughness: 0.28,
    metalness: 0.86,
  });
  const armaflexMat = new THREE.MeshStandardMaterial({
    color: 0x1f242b,
    roughness: 0.88,
    metalness: 0.04,
  });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  const drainWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.42,
    metalness: 0.05,
  });
  const fanDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.62,
    metalness: 0.3,
  });
  const yellowWireMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.6,
  });
  const clipMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.3,
    metalness: 0.76,
  });
  const edgeLineMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1 });

  const wallX = -depth / 2; // Flush with West corridor wall (x = 0), +X faces hallway
  const cy = height / 2;
  const rimThick = 0.022;
  const rimDepth = 0.018;

  // Dark recessed cavity backplate
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(0.003, height - rimThick * 1.4, width - rimThick * 1.4),
    cavityMat
  );
  back.position.set(wallX + 0.0015, cy, 0);
  group.add(back);

  // Inner galvanized cabinet walls
  const innerTop = new THREE.Mesh(
    new THREE.BoxGeometry(rimDepth, 0.005, width - rimThick * 1.4),
    galvMat
  );
  innerTop.position.set(wallX + rimDepth / 2, height - rimThick * 0.7, 0);
  group.add(innerTop);
  const innerBot = innerTop.clone();
  innerBot.position.set(wallX + rimDepth / 2, rimThick * 0.7, 0);
  group.add(innerBot);

  const innerLeft = new THREE.Mesh(
    new THREE.BoxGeometry(rimDepth, height - rimThick * 1.4, 0.005),
    galvMat
  );
  innerLeft.position.set(wallX + rimDepth / 2, cy, -width / 2 + rimThick * 0.7);
  group.add(innerLeft);
  const innerRight = innerLeft.clone();
  innerRight.position.set(wallX + rimDepth / 2, cy, width / 2 - rimThick * 0.7);
  group.add(innerRight);

  // Outer white powder-coated mounting flange
  const topRim = new THREE.Mesh(
    new THREE.BoxGeometry(rimDepth, rimThick, width),
    frameMat
  );
  topRim.position.set(wallX + rimDepth / 2, height - rimThick / 2, 0);
  group.add(topRim);

  const botRim = topRim.clone();
  botRim.position.set(wallX + rimDepth / 2, rimThick / 2, 0);
  group.add(botRim);

  const leftRim = new THREE.Mesh(
    new THREE.BoxGeometry(rimDepth, height - rimThick * 2, rimThick),
    frameMat
  );
  leftRim.position.set(wallX + rimDepth / 2, cy, -width / 2 + rimThick / 2);
  group.add(leftRim);

  const rightRim = leftRim.clone();
  rightRim.position.set(wallX + rimDepth / 2, cy, width / 2 - rimThick / 2);
  group.add(rightRim);

  // Selection highlight box around the grille perimeter
  const hlMat = new THREE.LineBasicMaterial({
    color: 0x6366f1,
    transparent: true,
    opacity: 0,
  });
  const hlBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(depth + 0.012, height + 0.012, width + 0.012)),
    hlMat
  );
  hlBox.position.set(0, cy, 0);
  group.add(hlBox);
  highlightMats.push(hlMat);

  // Backing proxy so clicking inside the open recess toggles/selects too
  const frameProxy = new THREE.Mesh(
    new THREE.BoxGeometry(depth + 0.01, height + 0.01, width + 0.01),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  frameProxy.position.set(0, cy, 0);
  group.add(frameProxy);
  clickMeshes.push(frameProxy);

  // =========================================================================
  // INTERIOR: Ducted Dehumidifier Equipment (batteria, filtro, scarico, fan)
  // =========================================================================
  const interior = new THREE.Group();
  interior.position.set(wallX + 0.003, 0, 0);
  group.add(interior);

  // 1. Finned condensing/evaporating coil (batteria alettata) on North-center side
  const coilW = width * 0.48;
  const coilH = height * 0.56;
  const coilZ = -width * 0.16;
  const coilY = height * 0.52;
  const coilTex = makeCoilFinsTexture(maxAnisotropy);
  const coilBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, coilH, coilW),
    [
      new THREE.MeshStandardMaterial({ map: coilTex, roughness: 0.36, metalness: 0.55 }),
      alumMat,
      alumMat,
      alumMat,
      alumMat,
      alumMat,
    ]
  );
  coilBody.position.set(0.006, coilY, coilZ);
  interior.add(coilBody);

  // Copper U-bend return loops along left edge of coil
  for (let i = 0; i < 5; i++) {
    const uy = coilY - coilH * 0.36 + i * (coilH * 0.18);
    const ubend = new THREE.Mesh(
      new THREE.TorusGeometry(0.012, 0.0035, 6, 10, Math.PI),
      copperMat
    );
    ubend.rotation.y = Math.PI / 2;
    ubend.rotation.z = Math.PI / 2;
    ubend.position.set(0.007, uy, coilZ - coilW / 2 - 0.002);
    interior.add(ubend);
  }

  // 2. Insulated condensate drip tray (vaschetta condensa) at bottom of coil + drain pipe
  const trayW = width * 0.56;
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.013, 0.022, trayW),
    drainWhiteMat
  );
  tray.position.set(0.0065, rimThick + 0.026, coilZ + 0.01);
  interior.add(tray);

  const siphonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.007, rimThick + 0.022, coilZ + trayW * 0.38),
    new THREE.Vector3(0.008, rimThick + 0.01, coilZ + trayW * 0.44),
    new THREE.Vector3(0.007, rimThick + 0.024, coilZ + trayW * 0.52),
    new THREE.Vector3(0.006, rimThick + 0.004, coilZ + trayW * 0.62),
  ]);
  const drainPipe = new THREE.Mesh(
    new THREE.TubeGeometry(siphonCurve, 12, 0.0048, 7, false),
    drainWhiteMat
  );
  interior.add(drainPipe);

  // 3. Insulated chilled-water supply/return pipes (mandata/ritorno acqua refrigerata)
  const pipeBaseZ = coilZ + coilW / 2 + 0.032;
  for (const [pz, ringMat] of [
    [pipeBaseZ, blueMat],
    [pipeBaseZ + 0.028, redMat],
  ] as const) {
    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0085, height * 0.78, 10),
      armaflexMat
    );
    riser.position.set(0.007, height * 0.43, pz);
    interior.add(riser);

    // Collar rings
    for (const ry of [0.09, height * 0.68]) {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0096, 0.0096, 0.011, 10),
        ringMat
      );
      collar.position.set(0.007, ry, pz);
      interior.add(collar);
    }

    // Copper elbow stub feeding coil side
    const stub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0048, 0.0048, 0.038, 8),
      copperMat
    );
    stub.rotation.x = Math.PI / 2;
    stub.position.set(0.007, pz === pipeBaseZ ? coilY - 0.05 : coilY + 0.05, pz - 0.019);
    interior.add(stub);
  }

  // Tiny brass air bleed valve above pipe riser
  const bleedValve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0055, 0.0055, 0.022, 8),
    brassMat
  );
  bleedValve.position.set(0.007, height * 0.84, pipeBaseZ);
  interior.add(bleedValve);

  // 4. Compact tangential/radial dehumidifier fan scroll on South side (upper-right)
  const fanZ = width * 0.28;
  const fanY = height * 0.66;
  const fanHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.058, 0.012, 18),
    fanDarkMat
  );
  fanHousing.rotation.z = Math.PI / 2;
  fanHousing.position.set(0.006, fanY, fanZ);
  interior.add(fanHousing);

  const fanRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.044, 0.005, 8, 18),
    alumMat
  );
  fanRim.rotation.y = Math.PI / 2;
  fanRim.position.set(0.0125, fanY, fanZ);
  interior.add(fanRim);

  // Stylized impeller blades
  for (let b = 0; b < 6; b++) {
    const angle = (b / 6) * Math.PI * 2;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.034, 0.011),
      alumMat
    );
    blade.position.set(
      0.011,
      fanY + Math.sin(angle) * 0.02,
      fanZ + Math.cos(angle) * 0.02
    );
    blade.rotation.x = angle + 0.35;
    interior.add(blade);
  }

  // 5. Electronic control board & humidistat terminal box on lower-right
  const ctrlTex = makeDehumidControlTexture(maxAnisotropy);
  const ctrlBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.011, 0.072, 0.104),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  ctrlBox.position.set(0.006, height * 0.28, fanZ);
  interior.add(ctrlBox);

  const ctrlFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.098, 0.066),
    new THREE.MeshBasicMaterial({ map: ctrlTex })
  );
  ctrlFace.rotation.y = Math.PI / 2;
  ctrlFace.position.set(0.0118, height * 0.28, fanZ);
  interior.add(ctrlFace);

  // Yellow sensor wire loop linking coil probe to control board
  const probeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.008, coilY - coilH * 0.22, coilZ + coilW * 0.32),
    new THREE.Vector3(0.009, height * 0.24, pipeBaseZ + 0.015),
    new THREE.Vector3(0.009, height * 0.26, fanZ - 0.05),
  ]);
  interior.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(probeCurve, 10, 0.0018, 5, false),
      yellowWireMat
    )
  );

  // 6. Washable dust filter cassette on slide track (slides slightly sideways when open)
  const filterSlideGroup = new THREE.Group();
  filterSlideGroup.position.set(0.011, coilY, coilZ);
  interior.add(filterSlideGroup);

  const filtW = coilW * 0.72;
  const filtH = coilH * 0.78;
  const filtTex = makeFilterMeshTexture(maxAnisotropy);
  const filterPane = new THREE.Mesh(
    new THREE.PlaneGeometry(filtW, filtH),
    new THREE.MeshStandardMaterial({
      map: filtTex,
      roughness: 0.85,
      transparent: true,
      opacity: 0.72,
    })
  );
  filterPane.rotation.y = Math.PI / 2;
  filterSlideGroup.add(filterPane);

  // Thin aluminum frame around filter cassette
  const filterEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.004, filtH, filtW)),
    new THREE.LineBasicMaterial({ color: 0xe2e8f0 })
  );
  filterSlideGroup.add(filterEdge);

  // =========================================================================
  // REMOVABLE / HINGED WHITE LOUVERED GRILLE (grata a lamelle orientabili)
  // =========================================================================
  const grilleW = width - rimThick * 1.4;
  const grilleH = height - rimThick * 1.4;
  const grilleThick = 0.006;

  // Pivot at bottom-outer edge of mounting frame so opening swings (+X) outward & downward
  const grillePivot = new THREE.Group();
  grillePivot.position.set(wallX + rimDepth + grilleThick / 2, rimThick * 0.7, 0);
  group.add(grillePivot);

  // Slim white outer bezel of the grille door
  const bezelThick = 0.012;
  const gTop = new THREE.Mesh(
    new THREE.BoxGeometry(grilleThick, bezelThick, grilleW),
    frameMat
  );
  gTop.position.set(0, grilleH - bezelThick / 2, 0);
  gTop.castShadow = !isSoftwareGl;
  grillePivot.add(gTop);

  const gBot = gTop.clone();
  gBot.position.set(0, bezelThick / 2, 0);
  grillePivot.add(gBot);

  const gLeft = new THREE.Mesh(
    new THREE.BoxGeometry(grilleThick, grilleH - bezelThick * 2, bezelThick),
    frameMat
  );
  gLeft.position.set(0, grilleH / 2, -grilleW / 2 + bezelThick / 2);
  grillePivot.add(gLeft);

  const gRight = gLeft.clone();
  gRight.position.set(0, grilleH / 2, grilleW / 2 - bezelThick / 2);
  grillePivot.add(gRight);

  // Central horizontal crossbar dividing the tall grille into upper and lower louvered bays (matching real photo)
  const centerCrossbarH = 0.024;
  const centerCrossbar = new THREE.Mesh(
    new THREE.BoxGeometry(grilleThick * 1.15, centerCrossbarH, grilleW - bezelThick * 2),
    frameMat
  );
  centerCrossbar.position.set(0.0008, grilleH / 2, 0);
  grillePivot.add(centerCrossbar);

  // Subtle dark backing scrim behind slats so louvers read crisp even when closed
  const closedScrim = new THREE.Mesh(
    new THREE.PlaneGeometry(grilleW - bezelThick * 2, grilleH - bezelThick * 2),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    })
  );
  closedScrim.rotation.y = Math.PI / 2;
  closedScrim.position.set(-grilleThick * 0.45, grilleH / 2, 0);
  grillePivot.add(closedScrim);

  // Double-bay horizontal angled louvers (14 slats in lower bay + 14 slats in upper bay)
  const baySlatCount = 14;
  const bayBottomStart = bezelThick + 0.008;
  const bayBottomEnd = grilleH / 2 - centerCrossbarH / 2 - 0.008;
  const bayTopStart = grilleH / 2 + centerCrossbarH / 2 + 0.008;
  const bayTopEnd = grilleH - bezelThick - 0.008;
  for (const [bStart, bEnd] of [
    [bayBottomStart, bayBottomEnd],
    [bayTopStart, bayTopEnd],
  ] as const) {
    const baySpan = Math.max(0.04, bEnd - bStart);
    for (let i = 0; i < baySlatCount; i++) {
      const frac = baySlatCount > 1 ? i / (baySlatCount - 1) : 0.5;
      const sy = bStart + frac * baySpan;
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.013, 0.005, grilleW - bezelThick * 2),
        slatMat
      );
      slat.position.set(0.0014, sy, 0);
      slat.rotation.z = -0.34; // Angled downward toward floor like real return air grilles
      grillePivot.add(slat);
    }
  }

  // Subtle perimeter outline for architectural clarity
  const grilleOutline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(grilleThick + 0.001, grilleH, grilleW)),
    edgeLineMat
  );
  grilleOutline.position.set(0, grilleH / 2, 0);
  grillePivot.add(grilleOutline);

  // 4 subtle snap-clip / fastener caps at the corners of the grille bezel
  for (const [fy, fz] of [
    [bezelThick / 2 + 0.004, -grilleW / 2 + 0.02],
    [bezelThick / 2 + 0.004, grilleW / 2 - 0.02],
    [grilleH - bezelThick / 2 - 0.004, -grilleW / 2 + 0.02],
    [grilleH - bezelThick / 2 - 0.004, grilleW / 2 - 0.02],
  ] as const) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.0028, 10),
      clipMat
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.set(grilleThick / 2 + 0.0012, fy, fz);
    grillePivot.add(cap);
  }

  // Invisible full-face raycast target moving with the grille door so clicking any slat toggles it
  const grilleClickProxy = new THREE.Mesh(
    new THREE.BoxGeometry(grilleThick + 0.018, grilleH, grilleW),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  grilleClickProxy.position.set(0.002, grilleH / 2, 0);
  grillePivot.add(grilleClickProxy);
  clickMeshes.push(grilleClickProxy);

  return {
    group,
    grillePivot,
    filterSlideGroup,
    clickMeshes,
    highlightMats,
  };
}
