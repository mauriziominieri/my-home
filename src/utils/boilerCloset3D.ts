import * as THREE from 'three';

export interface BoilerClosetBuildParams {
  utilCx: number;
  utilSpan: number;
  baseY: number;
  heightM: number;
  frontZ: number;
  nicheBackZ: number;
  isDark: boolean;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  aluChannelMat: THREE.Material;
  boilerDoorMat: THREE.Material;
}

export interface BoilerClosetBuildResult {
  group: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  doorClickMeshes: THREE.Mesh[];
}

function makePleatedFilterTexture(
  baseColor: string,
  shadowColor: string,
  highlightColor: string,
  badgeText: string,
  badgeBg: string,
  pleatCount: number,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    const step = w / pleatCount;
    for (let i = 0; i < pleatCount; i++) {
      const x = i * step;
      const g = ctx.createLinearGradient(x, 0, x + step, 0);
      g.addColorStop(0, shadowColor);
      g.addColorStop(0.45, highlightColor);
      g.addColorStop(0.55, highlightColor);
      g.addColorStop(1, shadowColor);
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, step + 0.5, h);
    }

    // Subtle horizontal stiffening bead lines
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (const fy of [0.28, 0.52, 0.76]) {
      ctx.fillRect(0, Math.round(h * fy), w, 3);
    }

    // Crisp corner grade badge
    ctx.fillStyle = badgeBg;
    ctx.fillRect(10, 10, 58, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 39, 25);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeVmcPanelTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Small OLED screen
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, 18, 118, 60);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 118, 60);

    ctx.fillStyle = '#e879f9';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('VMC', 28, 38);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px monospace';
    ctx.fillText('G4 · F7', 28, 60);

    // Status LEDs (static)
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(166, 36, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('RUN', 180, 40);

    // Speed buttons
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(156 + i * 28, 54, 22, 18);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(156 + i * 28, 54, 22, 18);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeAristonPanelTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#e4e4e7';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ARISTON', w / 2, 24);

    // LCD display window
    ctx.fillStyle = '#0c192c';
    ctx.fillRect(48, 38, 160, 56);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(48, 38, 160, 56);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('21.5°', 60, 66);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '12px monospace';
    ctx.fillText('ACS 48°', 60, 84);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('PdC', 198, 55);
    ctx.fillStyle = '#fb923c';
    ctx.fillText('PAV', 198, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeGaugeDialTexture(accentColor: string, label: string, maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Arc band
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 18, Math.PI * 0.8, Math.PI * 1.65);
    ctx.stroke();

    // Ticks
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(s / 2 + Math.cos(a) * 34, s / 2 + Math.sin(a) * 34);
      ctx.lineTo(s / 2 + Math.cos(a) * 44, s / 2 + Math.sin(a) * 44);
      ctx.stroke();
    }

    // Needle
    const na = Math.PI * 1.25;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(s / 2, s / 2);
    ctx.lineTo(s / 2 + Math.cos(na) * 36, s / 2 + Math.sin(na) * 36);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, s / 2, s - 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeFilterBoxTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c89f6d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9c7548';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Label sticker
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(24, 30, 208, 96);
    ctx.fillStyle = '#a21caf';
    ctx.fillRect(24, 30, 208, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FILTRI VMC', w / 2, 48);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('G4 + F7', w / 2, 86);
    ctx.fillStyle = '#64748b';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('RICAMBIO', w / 2, 110);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds the recessed boiler/VMC utility closet on Camera Maurizio's North facade (facing -Z).
 * Local space: origin at (utilCx, 0, frontZ); local +Z extends inward into the recessed wall niche.
 */
export function buildBoilerVmcCloset(params: BoilerClosetBuildParams): BoilerClosetBuildResult {
  const {
    utilCx,
    utilSpan,
    baseY,
    heightM,
    frontZ,
    nicheBackZ,
    isDark,
    isSoftwareGl,
    maxAnisotropy,
    aluChannelMat,
    boilerDoorMat,
  } = params;

  const group = new THREE.Group();
  group.position.set(utilCx, 0, frontZ);

  const depth = Math.max(0.08, nicheBackZ - frontZ); // default ~0.25m (inward along +Z)
  const halfW = utilSpan / 2;
  const topY = baseY + heightM;
  const castSh = !isSoftwareGl;

  // Materials
  const cavityWallMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x6b7280 : 0xdde2e8,
    roughness: 0.88,
    metalness: 0.0,
  });
  const cavityFloorMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x4b5563 : 0xc5ccd4,
    roughness: 0.82,
    metalness: 0.0,
  });
  const whiteEnamelMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xe5e7eb : 0xf8fafc,
    roughness: 0.34,
    metalness: 0.08,
  });
  const slateBoxMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.56,
    metalness: 0.25,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.55,
  });
  const galvDuctMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2cc,
    roughness: 0.32,
    metalness: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a24c,
    roughness: 0.26,
    metalness: 0.86,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc27b52,
    roughness: 0.28,
    metalness: 0.84,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.18,
    metalness: 0.92,
  });
  const insulationMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.86,
    metalness: 0.05,
  });
  const pexRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.42,
    metalness: 0.06,
  });
  const pexBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.42,
    metalness: 0.06,
  });
  const pexGreenMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.45,
    metalness: 0.06,
  });
  const pvcDrainMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.5,
    metalness: 0.05,
  });
  const sightGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.15,
    metalness: 0.0,
    transparent: true,
    opacity: 0.58,
    clearcoat: 0.8,
  });
  const sealMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Procedural textures
  const g4Tex = makePleatedFilterTexture('#64748b', '#334155', '#94a3b8', 'G4', '#2563eb', 14, maxAnisotropy);
  const f7Tex = makePleatedFilterTexture('#e2e8f0', '#94a3b8', '#f8fafc', 'F7', '#a21caf', 20, maxAnisotropy);
  const vmcPanelTex = makeVmcPanelTexture(maxAnisotropy);
  const aristonPanelTex = makeAristonPanelTexture(maxAnisotropy);
  const barGaugeTex = makeGaugeDialTexture('#22c55e', 'BAR', maxAnisotropy);
  const hotGaugeTex = makeGaugeDialTexture('#ef4444', '°C', maxAnisotropy);
  const coldGaugeTex = makeGaugeDialTexture('#3b82f6', '°C', maxAnisotropy);
  const filterBoxTex = makeFilterBoxTexture(maxAnisotropy);

  const g4FilterMat = new THREE.MeshStandardMaterial({
    map: g4Tex,
    roughness: 0.92,
    metalness: 0.0,
  });
  const f7FilterMat = new THREE.MeshStandardMaterial({
    map: f7Tex,
    roughness: 0.9,
    metalness: 0.0,
  });
  const vmcPanelMat = new THREE.MeshStandardMaterial({
    map: vmcPanelTex,
    emissiveMap: vmcPanelTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.2,
  });
  const aristonPanelMat = new THREE.MeshStandardMaterial({
    map: aristonPanelTex,
    emissiveMap: aristonPanelTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.18,
  });
  const filterBoxMat = new THREE.MeshStandardMaterial({
    map: filterBoxTex,
    roughness: 0.85,
    metalness: 0.0,
  });
  const barGaugeMat = new THREE.MeshStandardMaterial({
    map: barGaugeTex,
    roughness: 0.25,
    metalness: 0.05,
  });
  const hotGaugeMat = new THREE.MeshStandardMaterial({
    map: hotGaugeTex,
    roughness: 0.25,
    metalness: 0.05,
  });
  const coldGaugeMat = new THREE.MeshStandardMaterial({
    map: coldGaugeTex,
    roughness: 0.25,
    metalness: 0.05,
  });
  const actuatorBandMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.4,
    metalness: 0.1,
  });
  const filterTabF7Mat = new THREE.MeshStandardMaterial({
    color: 0xa21caf,
    roughness: 0.45,
    metalness: 0.08,
  });
  const filterTabG4Mat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.45,
    metalness: 0.08,
  });

  // Helper: orient face toward -Z (outside/terrace)
  const addWallBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // =========================================================================
  // 1. ARCHITECTURAL NICHE LINING + 4-BAR ALUMINUM FRAME
  // =========================================================================
  addWallBox(utilSpan, heightM, 0.008, 0, baseY + heightM / 2, depth - 0.004, cavityWallMat); // Back liner
  addWallBox(utilSpan, 0.012, depth, 0, baseY + 0.006, depth / 2, cavityFloorMat); // Niche floor shelf
  addWallBox(utilSpan, 0.01, depth, 0, topY - 0.005, depth / 2, cavityWallMat); // Niche soffit
  addWallBox(0.01, heightM, depth, -halfW + 0.005, baseY + heightM / 2, depth / 2, cavityWallMat); // West jamb
  addWallBox(0.01, heightM, depth, halfW - 0.005, baseY + heightM / 2, depth / 2, cavityWallMat); // East jamb

  // Perimeter 4-bar aluminum frame (open interior!)
  const fT = 0.026;
  const fD = 0.036;
  addWallBox(utilSpan, fT, fD, 0, topY - fT / 2, 0.006, aluChannelMat); // Top bar
  addWallBox(utilSpan, fT, fD, 0, baseY + fT / 2, 0.006, aluChannelMat); // Bottom bar
  addWallBox(fT, heightM, fD, -halfW + fT / 2, baseY + heightM / 2, 0.006, aluChannelMat); // Left bar
  addWallBox(fT, heightM, fD, halfW - fT / 2, baseY + heightM / 2, 0.006, aluChannelMat); // Right bar

  // Center subtle interior divider rail behind doors (vertical stiffening strip only on top/bottom? No, clear access!)
  const contentDepth = depth - 0.012; // max Z from frontZ
  const backFaceZ = contentDepth - 0.004;

  // Scale helper for compact exterior wall thickness (if user narrows tExt)
  const dScale = Math.min(1, Math.max(0.45, (depth - 0.04) / 0.21));
  const unitD = (targetD: number) => Math.min(targetD * dScale, Math.max(0.04, depth - 0.045));

  // Interior utility layout coordinates (scaled gently to utilSpan)
  const sx = Math.min(1, utilSpan / 1.3);
  const leftZoneCx = -halfW * 0.48;
  const rightZoneCx = halfW * 0.48;

  // =========================================================================
  // 2. UNITA' VMC CON RECUPERO DI CALORE + FILTRI G4 / F7 (Upper-Left)
  // =========================================================================
  const vmcW = 0.56 * sx;
  const vmcH = 0.62;
  const vmcD = unitD(0.175);
  const vmcCy = baseY + 1.56;
  const vmcZ = backFaceZ - vmcD / 2 - 0.004;
  const vmcGroup = new THREE.Group();
  vmcGroup.position.set(leftZoneCx, vmcCy, vmcZ);
  group.add(vmcGroup);

  const vmcBody = new THREE.Mesh(new THREE.BoxGeometry(vmcW, vmcH, vmcD), whiteEnamelMat);
  vmcBody.castShadow = castSh;
  vmcBody.receiveShadow = true;
  vmcGroup.add(vmcBody);

  // Dark upper/side service rim
  const vmcTrim = new THREE.Mesh(new THREE.BoxGeometry(vmcW - 0.02, vmcH - 0.02, 0.01), slateBoxMat);
  vmcTrim.position.set(0, 0, -vmcD / 2 - 0.002);
  vmcGroup.add(vmcTrim);

  // Front white recessed cover plate with lower display
  const vmcPanelFace = new THREE.Mesh(new THREE.BoxGeometry(vmcW - 0.05, 0.12, 0.01), vmcPanelMat);
  vmcPanelFace.position.set(0, -vmcH / 2 + 0.085, -vmcD / 2 - 0.008);
  vmcGroup.add(vmcPanelFace);

  // Two prominent front-access pleated filter bays (G4 ripresa + F7 mandata)
  const filtW = vmcW * 0.41;
  const filtH = 0.28;
  const filtD = 0.032;
  const filtY = 0.075;
  const filtZ = -vmcD / 2 - 0.012;

  const addFilterCartridge = (
    offsetX: number,
    mediaMat: THREE.Material,
    tabMat: THREE.Material
  ) => {
    const fGrp = new THREE.Group();
    fGrp.position.set(offsetX, filtY, filtZ);
    vmcGroup.add(fGrp);

    // Molded frame surround
    const frame = new THREE.Mesh(new THREE.BoxGeometry(filtW + 0.016, filtH + 0.016, filtD), darkMetalMat);
    fGrp.add(frame);
    // Pleated filter media (facing -Z toward open doors!)
    const media = new THREE.Mesh(new THREE.PlaneGeometry(filtW, filtH), mediaMat);
    media.position.set(0, 0, -filtD / 2 - 0.001);
    media.rotation.y = Math.PI;
    fGrp.add(media);
    // Pull tab handle bar for easy removal
    const tab = new THREE.Mesh(new THREE.BoxGeometry(filtW * 0.42, 0.022, 0.014), tabMat);
    tab.position.set(0, -filtH / 2 + 0.022, -filtD / 2 - 0.007);
    fGrp.add(tab);
  };

  addFilterCartridge(-vmcW * 0.23, g4FilterMat, filterTabG4Mat);
  addFilterCartridge(vmcW * 0.23, f7FilterMat, filterTabF7Mat);

  // Top label bar above filters
  const vmcHeaderStrip = new THREE.Mesh(new THREE.BoxGeometry(vmcW - 0.04, 0.055, 0.012), whiteEnamelMat);
  vmcHeaderStrip.position.set(0, vmcH / 2 - 0.055, -vmcD / 2 - 0.006);
  vmcGroup.add(vmcHeaderStrip);

  // 4 top circular insulated duct spigots ascending into the soffit (aria esterna, mandata, ripresa, espulsione)
  const ductR = Math.min(0.052, vmcD * 0.34);
  const ductLen = Math.max(0.08, topY - (vmcCy + vmcH / 2) - 0.005);
  const ductRingMats = [pexBlueMat, pexGreenMat, pexRedMat, pvcDrainMat];
  for (let i = 0; i < 4; i++) {
    const dx = -vmcW * 0.36 + i * (vmcW * 0.24);
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(ductR, ductR, ductLen, 14), galvDuctMat);
    duct.position.set(dx, vmcH / 2 + ductLen / 2, 0);
    vmcGroup.add(duct);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(ductR + 0.003, 0.007, 8, 16), ductRingMats[i]);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(dx, vmcH / 2 + 0.025, 0);
    vmcGroup.add(ring);
  }

  // VMC mounting brackets
  for (const bx of [-vmcW * 0.45, vmcW * 0.45]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.012), galvDuctMat);
    br.position.set(bx, -vmcH / 2 - 0.012, vmcD / 2 - 0.01);
    vmcGroup.add(br);
  }

  // VMC condensate drain hose descending to siphon
  const vmcCondCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(leftZoneCx + vmcW * 0.38, vmcCy - vmcH / 2, vmcZ + 0.02),
    new THREE.Vector3(leftZoneCx + vmcW * 0.44, baseY + 1.02, vmcZ + 0.02),
    new THREE.Vector3(0.04, baseY + 0.62, backFaceZ - 0.03),
    new THREE.Vector3(rightZoneCx - 0.14, baseY + 0.36, backFaceZ - 0.035),
  ]);
  const vmcCondTube = new THREE.Mesh(new THREE.TubeGeometry(vmcCondCurve, 18, 0.0085, 8, false), pvcDrainMat);
  group.add(vmcCondTube);

  // =========================================================================
  // 3. COLLETTORE IMPIANTO RADIANTE A PAVIMENTO CALDO/FREDDO (Lower-Left)
  // =========================================================================
  const manW = 0.54 * sx;
  const manH = 0.46;
  const manD = unitD(0.115);
  const manCy = baseY + 0.72;
  const manZ = backFaceZ - manD / 2 - 0.004;
  const manGroup = new THREE.Group();
  manGroup.position.set(leftZoneCx, manCy, manZ);
  group.add(manGroup);

  // Recessed sheet-metal manifold box frame + dark slate backplate
  const manBack = new THREE.Mesh(new THREE.BoxGeometry(manW, manH, 0.012), slateBoxMat);
  manBack.position.set(0, 0, manD / 2 - 0.006);
  manGroup.add(manBack);
  // 4-sided white outer bezel
  const mbT = 0.018;
  for (const [bw, bh, bx, by] of [
    [manW + 0.02, mbT, 0, manH / 2],
    [manW + 0.02, mbT, 0, -manH / 2],
    [mbT, manH + 0.02, -manW / 2, 0],
    [mbT, manH + 0.02, manW / 2, 0],
  ] as const) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, manD), whiteEnamelMat);
    rail.position.set(bx, by, 0);
    manGroup.add(rail);
  }

  const barLen = manW * 0.76;
  const barX = 0.02;
  const barZ = -0.006;
  const supplyY = 0.088;
  const returnY = -0.068;
  const loopCount = 7;

  // Supply bar (top, red / hot-cold feed) + Return bar (bottom, blue)
  const supplyBar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.036, 0.034), brassMat);
  supplyBar.position.set(barX, supplyY, barZ);
  manGroup.add(supplyBar);

  const returnBar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.036, 0.034), brassMat);
  returnBar.position.set(barX, returnY, barZ);
  manGroup.add(returnBar);

  // Main shut-off valves on right side of bars
  const redHandle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.014, 0.016), pexRedMat);
  redHandle.position.set(barX + barLen / 2 + 0.022, supplyY + 0.026, barZ - 0.016);
  manGroup.add(redHandle);
  const blueHandle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.014, 0.016), pexBlueMat);
  blueHandle.position.set(barX + barLen / 2 + 0.022, returnY + 0.026, barZ - 0.016);
  manGroup.add(blueHandle);

  // Analog temperature dials on right manifold end
  const hotDial = new THREE.Mesh(new THREE.CircleGeometry(0.021, 16), hotGaugeMat);
  hotDial.position.set(barX + barLen / 2 + 0.024, supplyY, barZ - 0.022);
  hotDial.rotation.y = Math.PI;
  manGroup.add(hotDial);
  const coldDial = new THREE.Mesh(new THREE.CircleGeometry(0.021, 16), coldGaugeMat);
  coldDial.position.set(barX + barLen / 2 + 0.024, returnY, barZ - 0.022);
  coldDial.rotation.y = Math.PI;
  manGroup.add(coldDial);

  // Air vent jolly valves on left end
  for (const vy of [supplyY, returnY]) {
    const jolly = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.042, 10), brassMat);
    jolly.position.set(barX - barLen / 2 - 0.016, vy + 0.032, barZ);
    manGroup.add(jolly);
  }

  // 7 flow meters (upper bar) + 7 electrothermal zone actuators (lower bar) + PEX loops descending to floor
  const firstLoopX = barX - barLen / 2 + 0.032;
  const loopStepX = (barLen - 0.064) / (loopCount - 1);
  for (let i = 0; i < loopCount; i++) {
    const lx = firstLoopX + i * loopStepX;

    // Sight-glass flow meter (flussimetro)
    const fmGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.046, 10), sightGlassMat);
    fmGlass.position.set(lx, supplyY + 0.039, barZ - 0.002);
    manGroup.add(fmGlass);
    const fmFloat = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8), pexRedMat);
    fmFloat.position.set(lx, supplyY + 0.036 + (i % 3) * 0.006, barZ - 0.002);
    manGroup.add(fmFloat);
    const fmCap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10), darkMetalMat);
    fmCap.position.set(lx, supplyY + 0.064, barZ - 0.002);
    manGroup.add(fmCap);

    // Electrothermal actuator head (testina elettrotermica)
    const actBody = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.044, 10), whiteEnamelMat);
    actBody.position.set(lx, returnY + 0.038, barZ - 0.002);
    manGroup.add(actBody);
    const actBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.009, 10), actuatorBandMat);
    actBand.position.set(lx, returnY + 0.052, barZ - 0.002);
    manGroup.add(actBand);

    // PEX-a supply (red) & return (blue) pipes descending to floor plinth
    const pipeLen = Math.max(0.2, manCy + returnY - baseY - 0.02);
    const supPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, pipeLen + (supplyY - returnY), 8), pexRedMat);
    supPipe.position.set(lx - 0.008, (supplyY - pipeLen - (supplyY - returnY)) / 2 + 0.01, barZ + 0.016);
    manGroup.add(supPipe);
    const retPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, pipeLen, 8), pexBlueMat);
    retPipe.position.set(lx + 0.008, returnY - pipeLen / 2 - 0.01, barZ + 0.016);
    manGroup.add(retPipe);
  }

  // Zone wiring terminal block (morsettiera Rehau / zone) on left of manifold box
  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.085, 0.038), whiteEnamelMat);
  termBox.position.set(leftZoneCx - manW / 2 + 0.06, baseY + 1.07, backFaceZ - 0.024);
  group.add(termBox);
  const termLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.006), actuatorBandMat);
  termLed.position.set(leftZoneCx - manW / 2 + 0.06, baseY + 1.08, backFaceZ - 0.044);
  group.add(termLed);

  // Spare VMC filters box + loose pleated F7 cartridge tucked neatly on niche floor (bottom-left)
  const boxW = 0.24;
  const boxH = 0.16;
  const boxD = Math.min(0.14, depth - 0.055);
  const fBox = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), filterBoxMat);
  fBox.position.set(-halfW + boxW / 2 + 0.045, baseY + 0.012 + boxH / 2, backFaceZ - boxD / 2 - 0.01);
  fBox.castShadow = castSh;
  group.add(fBox);

  const spareFilt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.026), whiteEnamelMat);
  spareFilt.position.set(-halfW + boxW + 0.14, baseY + 0.012 + 0.11, backFaceZ - 0.035);
  spareFilt.rotation.x = -0.14;
  group.add(spareFilt);
  const spareFace = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.2), f7FilterMat);
  spareFace.position.set(-halfW + boxW + 0.14, baseY + 0.012 + 0.11, backFaceZ - 0.049);
  spareFace.rotation.set(0.14, Math.PI, 0);
  group.add(spareFace);

  // =========================================================================
  // 4. MODULO IDRONICO POMPA DI CALORE / CALDAIA ACS ARISTON (Upper-Right)
  // =========================================================================
  const hydW = 0.44 * sx;
  const hydH = 0.88;
  const hydD = unitD(0.185);
  const hydCy = baseY + 1.48;
  const hydZ = backFaceZ - hydD / 2 - 0.004;
  const hydGroup = new THREE.Group();
  hydGroup.position.set(rightZoneCx, hydCy, hydZ);
  group.add(hydGroup);

  const hydBody = new THREE.Mesh(new THREE.BoxGeometry(hydW, hydH, hydD), whiteEnamelMat);
  hydBody.castShadow = castSh;
  hydBody.receiveShadow = true;
  hydGroup.add(hydBody);

  // Subtle vertical rounded-corner chamfer bevel strips
  for (const side of [-1, 1]) {
    const bevel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, hydH, 8), whiteEnamelMat);
    bevel.position.set(side * (hydW / 2 - 0.01), 0, -hydD / 2 + 0.01);
    hydGroup.add(bevel);
  }

  // Dark Ariston control panel LCD
  const aristonFace = new THREE.Mesh(new THREE.BoxGeometry(hydW * 0.72, 0.15, 0.012), aristonPanelMat);
  aristonFace.position.set(0, -hydH / 2 + 0.18, -hydD / 2 - 0.006);
  hydGroup.add(aristonFace);

  // Recessed dark lower valve skirt
  const hydSkirt = new THREE.Mesh(new THREE.BoxGeometry(hydW - 0.02, 0.06, hydD - 0.02), darkMetalMat);
  hydSkirt.position.set(0, -hydH / 2 - 0.025, 0.006);
  hydGroup.add(hydSkirt);

  // Top coaxial flue / sensor collar
  const flueR = Math.min(0.045, hydD * 0.3);
  const flueLen = Math.max(0.08, topY - (hydCy + hydH / 2) - 0.005);
  const flue = new THREE.Mesh(new THREE.CylinderGeometry(flueR, flueR, flueLen, 14), whiteEnamelMat);
  flue.position.set(0, hydH / 2 + flueLen / 2, 0);
  hydGroup.add(flue);
  const flueCollar = new THREE.Mesh(new THREE.CylinderGeometry(flueR + 0.008, flueR + 0.008, 0.025, 14), sealMat);
  flueCollar.position.set(0, hydH / 2 + 0.015, 0);
  hydGroup.add(flueCollar);

  // Analog pressure gauge below hydrobox
  const pGaugeCase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.024, 16), chromeMat);
  pGaugeCase.rotation.x = Math.PI / 2;
  pGaugeCase.position.set(rightZoneCx - hydW * 0.25, hydCy - hydH / 2 - 0.095, hydZ - hydD / 2 + 0.022);
  group.add(pGaugeCase);
  const pGaugeDial = new THREE.Mesh(new THREE.CircleGeometry(0.027, 16), barGaugeMat);
  pGaugeDial.rotation.y = Math.PI;
  pGaugeDial.position.set(rightZoneCx - hydW * 0.25, hydCy - hydH / 2 - 0.095, hydZ - hydD / 2 + 0.009);
  group.add(pGaugeDial);

  // =========================================================================
  // 5. TUBAZIONI IDRAULICHE, DEFANGATORE, VASO ESPANSIONE, SIFONE & SEZIONATORE
  // =========================================================================
  const pipeOffsets = [-0.14, -0.07, 0.0, 0.07, 0.14];
  const pipeSpecs: Array<{ r: number; mat: THREE.Material; endY: number }> = [
    { r: 0.017, mat: insulationMat, endY: baseY + 0.72 }, // Mandata riscaldamento/raffrescamento
    { r: 0.017, mat: insulationMat, endY: baseY + 0.66 }, // Ritorno + defangatore
    { r: 0.012, mat: copperMat, endY: baseY + 0.02 },     // ACS calda
    { r: 0.012, mat: chromeMat, endY: baseY + 0.02 },     // Acqua fredda
    { r: 0.009, mat: brassMat, endY: baseY + 0.38 },      // Scarico sicurezza
  ];
  const pipeStartY = hydCy - hydH / 2 - 0.05;
  const pipeZ = backFaceZ - Math.min(0.045, depth * 0.22);

  pipeSpecs.forEach((spec, idx) => {
    const px = rightZoneCx + pipeOffsets[idx] * sx;
    const pLen = Math.max(0.05, pipeStartY - spec.endY);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(spec.r, spec.r, pLen, 10), spec.mat);
    pipe.position.set(px, spec.endY + pLen / 2, pipeZ);
    group.add(pipe);

    // Brass union nut + shutoff valve at top connection
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(spec.r + 0.006, spec.r + 0.006, 0.026, 6), brassMat);
    nut.position.set(px, pipeStartY - 0.03, pipeZ);
    group.add(nut);
  });

  // Horizontal insulated supply & return bridges connecting hydrobox to radiant floor manifold
  const bridgeX1 = leftZoneCx + manW / 2 - 0.02;
  const bridgeX2 = rightZoneCx + pipeOffsets[0] * sx;
  const bridgeLen = Math.max(0.1, bridgeX2 - bridgeX1);
  for (const [by, ringMat] of [
    [baseY + 0.805, pexRedMat],
    [baseY + 0.652, pexBlueMat],
  ] as const) {
    const hPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, bridgeLen, 10), insulationMat);
    hPipe.rotation.z = Math.PI / 2;
    hPipe.position.set((bridgeX1 + bridgeX2) / 2, by, pipeZ);
    group.add(hPipe);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.018, 10), ringMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(bridgeX1 + 0.04, by, pipeZ);
    group.add(collar);
  }

  // Inline magnetic dirt separator (Defangatore magnetico)
  const defX = rightZoneCx + pipeOffsets[1] * sx;
  const defY = baseY + 0.72;
  const defBody = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.125, 14), darkMetalMat);
  defBody.position.set(defX, defY, pipeZ);
  group.add(defBody);
  const defCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 6), brassMat);
  defCap.position.set(defX, defY + 0.058, pipeZ);
  group.add(defCap);
  const defPurge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 8), brassMat);
  defPurge.position.set(defX, defY - 0.072, pipeZ);
  group.add(defPurge);

  // Compact white/silver expansion vessel (Vaso di espansione)
  const expR = Math.min(0.072, depth * 0.34);
  const expH = 0.28;
  const expX = rightZoneCx + 0.11 * sx;
  const expY = baseY + 0.44;
  const expZ = backFaceZ - expR - 0.012;
  const expTank = new THREE.Mesh(new THREE.CapsuleGeometry(expR, expH - expR * 2, 6, 14), whiteEnamelMat);
  expTank.position.set(expX, expY, expZ);
  group.add(expTank);
  const expBand = new THREE.Mesh(new THREE.TorusGeometry(expR + 0.002, 0.005, 8, 18), pexRedMat);
  expBand.rotation.x = Math.PI / 2;
  expBand.position.set(expX, expY, expZ);
  group.add(expBand);

  // Condensate trap siphon (Sifone scarico condensa)
  const siphX = rightZoneCx - 0.14 * sx;
  const siphY = baseY + 0.36;
  const siphCup = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.085, 12), sightGlassMat);
  siphCup.position.set(siphX, siphY, pipeZ);
  group.add(siphCup);
  const siphPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 10), pvcDrainMat);
  siphPipe.position.set(siphX, baseY + 0.14, pipeZ);
  group.add(siphPipe);

  // Compact IP65 electrical isolator / breaker box (bottom-right)
  const elBoxW = 0.16;
  const elBoxH = 0.18;
  const elBoxD = 0.055;
  const elBox = new THREE.Mesh(new THREE.BoxGeometry(elBoxW, elBoxH, elBoxD), whiteEnamelMat);
  elBox.position.set(rightZoneCx + 0.12 * sx, baseY + 0.2, backFaceZ - elBoxD / 2 - 0.006);
  group.add(elBox);
  const elCover = new THREE.Mesh(new THREE.BoxGeometry(elBoxW - 0.025, 0.068, 0.012), darkMetalMat);
  elCover.position.set(rightZoneCx + 0.12 * sx, baseY + 0.21, backFaceZ - elBoxD - 0.008);
  group.add(elCover);
  for (let b = 0; b < 3; b++) {
    const toggle = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.022, 0.01),
      b === 0 ? pexRedMat : pexBlueMat
    );
    toggle.position.set(rightZoneCx + 0.12 * sx - 0.028 + b * 0.028, baseY + 0.21, backFaceZ - elBoxD - 0.015);
    group.add(toggle);
  }

  // =========================================================================
  // 6. DUE SPORTELLI APRIBILI (cerniere sui montanti esterni, apertura verso -Z)
  // =========================================================================
  const doorH = heightM - 0.06;
  const doorW = halfW - 0.024;
  const doorThick = 0.022;
  const doorCy = baseY + heightM / 2;
  const doorZ = -0.008;

  const doorClickMeshes: THREE.Mesh[] = [];

  const buildDoorLeaf = (side: -1 | 1) => {
    // Hinge at outer edge; door mesh extends toward center (local x = -side * doorW/2)
    const pivot = new THREE.Group();
    pivot.position.set(side * (halfW - 0.018), doorCy, doorZ);
    group.add(pivot);

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, doorThick), boilerDoorMat);
    leaf.position.set(-side * (doorW / 2), 0, 0);
    leaf.castShadow = castSh;
    leaf.receiveShadow = true;
    pivot.add(leaf);
    doorClickMeshes.push(leaf);

    // Brushed aluminum vertical recessed handle near meeting edge
    const handleX = -side * (doorW - 0.055);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.19, 0.01), chromeMat);
    handle.position.set(handleX, -0.08, -doorThick / 2 - 0.005);
    pivot.add(handle);
    const handleRecess = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.21, 0.004), slateBoxMat);
    handleRecess.position.set(handleX, -0.08, -doorThick / 2 - 0.002);
    pivot.add(handleRecess);

    // Bottom ventilation louver slats (authentic boiler/VMC closet detail)
    for (let s = 0; s < 4; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.56, 0.01, 0.006), slateBoxMat);
      slat.position.set(-side * (doorW / 2), -doorH / 2 + 0.14 + s * 0.026, -doorThick / 2 - 0.002);
      pivot.add(slat);
    }

    // Inner door gasket rim (visible when doors swing open)
    const innerRim = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.04, doorH - 0.04, 0.004), cavityWallMat);
    innerRim.position.set(-side * (doorW / 2), 0, doorThick / 2 + 0.002);
    pivot.add(innerRim);

    // Two small outer hinge knuckles
    for (const hy of [-doorH * 0.34, doorH * 0.34]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.045, 8), chromeMat);
      hinge.position.set(0, hy, -doorThick / 2 - 0.002);
      pivot.add(hinge);
    }

    return pivot;
  };

  const leftDoorPivot = buildDoorLeaf(-1);
  const rightDoorPivot = buildDoorLeaf(1);

  return {
    group,
    leftDoorPivot,
    rightDoorPivot,
    doorClickMeshes,
  };
}
