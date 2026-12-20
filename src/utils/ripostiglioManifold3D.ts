import * as THREE from 'three';

export interface RipostiglioManifoldBuildParams {
  totalWidth: number;
  maxHeight: number;
  depth: number;
  isDark: boolean;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}

export interface RipostiglioPanelCoverRig {
  pivot: THREE.Group;
  closedPos: THREE.Vector3;
  openPos: THREE.Vector3;
  openRotX: number;
  screws: Array<{
    group: THREE.Group;
    closedZ: number;
  }>;
}

export interface RipostiglioManifoldBuildResult {
  group: THREE.Group;
  coverRigs: RipostiglioPanelCoverRig[];
  clickMeshes: THREE.Mesh[];
  highlightMeshes: THREE.LineSegments[];
  highlightMats: THREE.LineBasicMaterial[];
}

function makeTempDialTexture(
  accentColor: string,
  label: string,
  valueAngleRad: number,
  maxAniso: number
): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Temperature arc band
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2 - 19, Math.PI * 0.78, Math.PI * 1.62);
    ctx.stroke();

    // Minor ticks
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
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(s / 2, s / 2);
    ctx.lineTo(
      s / 2 + Math.cos(valueAngleRad) * 36,
      s / 2 + Math.sin(valueAngleRad) * 36
    );
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, s / 2, s - 20);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeZoneStripTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 48;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);

    const zones = ['Z1 SOG', 'Z2 CUC', 'Z3 CAM', 'Z4 ROB', 'Z5 MAU', 'Z6 BAG'];
    const cellW = w / zones.length;
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    zones.forEach((z, idx) => {
      const cx = cellW * idx + cellW / 2;
      if (idx > 0) {
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(cellW * idx, 4);
        ctx.lineTo(cellW * idx, h - 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillText(z, cx, h / 2 + 1);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeTerminalBlockTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 192;
  const h = 128;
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

    // Header label
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ZONE 230V', 14, 24);

    // Green indicator dot (static)
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(w - 22, 20, 5, 0, Math.PI * 2);
    ctx.fill();

    // Terminal screw strip
    for (let i = 0; i < 6; i++) {
      const tx = 18 + i * 26;
      ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#64748b';
      ctx.fillRect(tx, 46, 20, 26);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(tx + 10, 59, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(tx + 6, 59);
      ctx.lineTo(tx + 14, 59);
      ctx.stroke();

      // Lower neutral/earth terminals
      ctx.fillStyle = i < 2 ? '#2563eb' : '#475569';
      ctx.fillRect(tx, 86, 20, 24);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(tx + 10, 98, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Smoothly animates both recessed distribution panels:
 * 1) Corner Phillips screws unscrew outward along +Z while spinning
 * 2) White covers slide clear of the wall flange and tilt down to rest on the floor
 */
export function applyRipostiglioPanelsAnimation(
  coverRigs: RipostiglioPanelCoverRig[],
  rawRatio: number
): void {
  const r = Math.max(0, Math.min(1, rawRatio));
  // Screws spin and back out first
  const rScrew = Math.min(1, r * 2.4);
  const easedScrew = rScrew * rScrew * (3 - 2 * rScrew);

  // Covers lift free and tilt forward-down toward floor after screws start loosening
  const rCoverRaw = Math.max(0, Math.min(1, (r - 0.16) / 0.84));
  const easedCover = rCoverRaw * rCoverRaw * (3 - 2 * rCoverRaw);

  for (const rig of coverRigs) {
    rig.pivot.position.lerpVectors(rig.closedPos, rig.openPos, easedCover);
    rig.pivot.rotation.x = easedCover * rig.openRotX;

    for (const s of rig.screws) {
      s.group.position.z = s.closedZ + easedScrew * 0.022;
      s.group.rotation.z = easedScrew * Math.PI * 3;
    }
  }
}

/**
 * Builds two side-by-side white recessed 4-screw distribution panels (`pannelli di derivazione`)
 * along the lower North wall of Ripostiglio (+Z facing into the room).
 */
export function buildRipostiglioManifoldPanels(
  params: RipostiglioManifoldBuildParams
): RipostiglioManifoldBuildResult {
  const { totalWidth, maxHeight, depth, isSoftwareGl, maxAnisotropy } = params;

  const group = new THREE.Group();
  const coverRigs: RipostiglioPanelCoverRig[] = [];
  const clickMeshes: THREE.Mesh[] = [];
  const highlightMeshes: THREE.LineSegments[] = [];
  const highlightMats: THREE.LineBasicMaterial[] = [];

  // Shared materials matching Camera Maurizio's junction box + realistic manifold hardware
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
    color: 0x1b222c,
    roughness: 0.9,
    metalness: 0.08,
  });
  const galvMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.56,
    metalness: 0.62,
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
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c38,
    roughness: 0.26,
    metalness: 0.86,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    roughness: 0.2,
    metalness: 0.88,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb86f42,
    roughness: 0.3,
    metalness: 0.82,
  });
  const pexRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.46,
    metalness: 0.04,
  });
  const pexBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.46,
    metalness: 0.04,
  });
  const armaflexMat = new THREE.MeshStandardMaterial({
    color: 0x1f242b,
    roughness: 0.88,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.58,
  });
  const actuatorWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.36,
    metalness: 0.05,
  });
  const actuatorBlueRingMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.38,
    metalness: 0.1,
  });
  const corrBlackMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.72,
    metalness: 0.05,
  });
  const corrGreyMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.68,
    metalness: 0.06,
  });
  const corrBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.56,
    metalness: 0.08,
  });
  const edgeLineMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1 });

  const wallZ = -depth / 2; // Flush with interior face of North wall (z = ripZ1)
  const rimThick = 0.017;
  const rimDepth = 0.016;
  const coverThick = 0.006;

  // Dynamic sizing proportional to totalWidth (default: 0.77 m -> 0.48 + 0.04 + 0.25)
  const gap = 0.04;
  const leftW = Math.min(0.48, Math.max(0.32, (totalWidth - gap) * 0.658));
  const rightW = Math.min(0.25, Math.max(0.18, totalWidth - gap - leftW));
  const leftH = Math.min(0.42, maxHeight);
  const rightH = Math.min(0.34, leftH * 0.81);
  const leftCx = -totalWidth / 2 + leftW / 2;
  const rightCx = totalWidth / 2 - rightW / 2;
  const leftBaseY = 0;
  const rightBaseY = (leftH - rightH) / 2; // Vertically centered next to main manifold panel

  const buildPanelShellAndCover = (
    cx: number,
    baseY: number,
    w: number,
    h: number
  ): {
    interior: THREE.Group;
    coverRig: RipostiglioPanelCoverRig;
    coverMesh: THREE.Mesh;
  } => {
    const cy = baseY + h / 2;
    const shell = new THREE.Group();
    shell.position.set(cx, 0, 0);
    group.add(shell);

    // Dark recessed cavity backplate
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(w - rimThick * 1.4, h - rimThick * 1.4, 0.003),
      cavityMat
    );
    back.position.set(0, cy, wallZ + 0.0015);
    shell.add(back);

    // Inner galvanized box side walls
    const innerTop = new THREE.Mesh(
      new THREE.BoxGeometry(w - rimThick * 1.4, 0.005, rimDepth),
      galvMat
    );
    innerTop.position.set(0, baseY + h - rimThick * 0.7, wallZ + rimDepth / 2);
    shell.add(innerTop);
    const innerBot = innerTop.clone();
    innerBot.position.set(0, baseY + rimThick * 0.7, wallZ + rimDepth / 2);
    shell.add(innerBot);

    const innerLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, h - rimThick * 1.4, rimDepth),
      galvMat
    );
    innerLeft.position.set(-w / 2 + rimThick * 0.7, cy, wallZ + rimDepth / 2);
    shell.add(innerLeft);
    const innerRight = innerLeft.clone();
    innerRight.position.set(w / 2 - rimThick * 0.7, cy, wallZ + rimDepth / 2);
    shell.add(innerRight);

    // Outer white mounting flange/rim
    const topRim = new THREE.Mesh(
      new THREE.BoxGeometry(w, rimThick, rimDepth),
      frameMat
    );
    topRim.position.set(0, baseY + h - rimThick / 2, wallZ + rimDepth / 2);
    shell.add(topRim);

    const botRim = topRim.clone();
    botRim.position.set(0, baseY + rimThick / 2, wallZ + rimDepth / 2);
    shell.add(botRim);

    const leftRim = new THREE.Mesh(
      new THREE.BoxGeometry(rimThick, h - rimThick * 2, rimDepth),
      frameMat
    );
    leftRim.position.set(-w / 2 + rimThick / 2, cy, wallZ + rimDepth / 2);
    shell.add(leftRim);

    const rightRim = leftRim.clone();
    rightRim.position.set(w / 2 - rimThick / 2, cy, wallZ + rimDepth / 2);
    shell.add(rightRim);

    // Interior group clipped optically inside the box recess
    const interior = new THREE.Group();
    interior.position.set(0, baseY, wallZ + 0.003);
    shell.add(interior);

    // Subtle selection highlight outline around each panel
    const hlMat = new THREE.LineBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: 0,
    });
    const hlGeo = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(w + 0.012, h + 0.012, rimDepth + coverThick + 0.01)
    );
    const hlBox = new THREE.LineSegments(hlGeo, hlMat);
    hlBox.position.set(0, cy, wallZ + (rimDepth + coverThick) / 2);
    shell.add(hlBox);
    highlightMeshes.push(hlBox);
    highlightMats.push(hlMat);

    // Invisible backing raycast proxy inside the panel frame so clicking the open recess works too
    const frameProxy = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.01, h + 0.01, rimDepth + coverThick + 0.012),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    frameProxy.position.set(0, cy, wallZ + (rimDepth + coverThick) / 2);
    shell.add(frameProxy);
    clickMeshes.push(frameProxy);

    // Bottom-pivoted removable white cover plate + 4 corner Phillips screws
    const coverW = w - 0.006;
    const coverH = h - 0.006;
    const coverPivot = new THREE.Group();
    const closedPos = new THREE.Vector3(
      cx,
      baseY + 0.003,
      wallZ + rimDepth + coverThick / 2
    );
    // Resting neatly forward-down on the floor tile (~7 cm clear of Scarpiera Torre)
    const openPos = new THREE.Vector3(cx, -0.115, wallZ + 0.042);
    coverPivot.position.copy(closedPos);
    group.add(coverPivot);

    const coverMesh = new THREE.Mesh(
      new THREE.BoxGeometry(coverW, coverH, coverThick),
      coverMat
    );
    coverMesh.position.set(0, coverH / 2, 0);
    coverMesh.castShadow = !isSoftwareGl;
    coverPivot.add(coverMesh);
    clickMeshes.push(coverMesh);

    const coverEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(coverW, coverH, coverThick + 0.001)),
      edgeLineMat
    );
    coverEdge.position.set(0, coverH / 2, 0);
    coverPivot.add(coverEdge);

    // 4 corner Phillips screws (viti a croce negli angoli)
    const screwInsetX = 0.021;
    const screwInsetY = 0.021;
    const screwCoords = [
      { x: -coverW / 2 + screwInsetX, y: screwInsetY },
      { x: coverW / 2 - screwInsetX, y: screwInsetY },
      { x: -coverW / 2 + screwInsetX, y: coverH - screwInsetY },
      { x: coverW / 2 - screwInsetX, y: coverH - screwInsetY },
    ];
    const screws: RipostiglioPanelCoverRig['screws'] = [];
    const screwClosedZ = coverThick / 2 + 0.0012;
    for (const sc of screwCoords) {
      const sg = new THREE.Group();
      sg.position.set(sc.x, sc.y, screwClosedZ);

      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0058, 0.0058, 0.0028, 12),
        screwMat
      );
      head.rotation.x = Math.PI / 2;
      sg.add(head);

      const slotH = new THREE.Mesh(
        new THREE.BoxGeometry(0.0072, 0.0015, 0.0014),
        slotMat
      );
      slotH.position.set(0, 0, 0.0013);
      sg.add(slotH);

      const slotV = new THREE.Mesh(
        new THREE.BoxGeometry(0.0015, 0.0072, 0.0014),
        slotMat
      );
      slotV.position.set(0, 0, 0.0013);
      sg.add(slotV);

      const shank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.002, 0.002, 0.017, 8),
        screwMat
      );
      shank.rotation.x = Math.PI / 2;
      shank.position.set(0, 0, -0.0085);
      sg.add(shank);

      coverPivot.add(sg);
      screws.push({ group: sg, closedZ: screwClosedZ });
    }

    const coverRig: RipostiglioPanelCoverRig = {
      pivot: coverPivot,
      closedPos,
      openPos,
      openRotX: Math.PI * 0.45,
      screws,
    };
    coverRigs.push(coverRig);

    return { interior, coverRig, coverMesh };
  };

  // =========================================================================
  // LEFT PANEL: Radiant Floor Heating/Cooling Manifold (Collettore 6 circuiti)
  // =========================================================================
  const leftPanel = buildPanelShellAndCover(leftCx, leftBaseY, leftW, leftH);
  const li = leftPanel.interior;

  // Inner mounting brackets (vertical galvanized steel rails)
  for (const bx of [-leftW * 0.36, leftW * 0.36]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, leftH - 0.06, 0.004),
      galvMat
    );
    rail.position.set(bx, leftH / 2, 0.002);
    li.add(rail);
  }

  // Printed zone label strip across upper cavity
  const zoneStripTex = makeZoneStripTexture(maxAnisotropy);
  const zoneStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(leftW - 0.14, 0.024),
    new THREE.MeshBasicMaterial({ map: zoneStripTex })
  );
  zoneStrip.position.set(0.015, leftH - 0.048, 0.0022);
  li.add(zoneStrip);

  // Brass manifold bar positions (recessed cleanly behind cover)
  const barW = leftW - 0.13;
  const barCx = 0.022;
  const barZ = 0.008;
  const supplyY = leftH * 0.67; // Upper bar: mandata (caldo/freddo)
  const returnY = leftH * 0.41; // Lower bar: ritorno

  // Side mounting clamps holding both brass bars
  for (const clampX of [barCx - barW / 2 + 0.018, barCx + barW / 2 - 0.018]) {
    const clamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, supplyY - returnY + 0.036, 0.008),
      chromeMat
    );
    clamp.position.set(clampX, (supplyY + returnY) / 2, barZ - 0.003);
    li.add(clamp);
  }

  // Brass Supply Bar (Mandata)
  const supplyBar = new THREE.Mesh(
    new THREE.BoxGeometry(barW, 0.02, 0.011),
    brassMat
  );
  supplyBar.position.set(barCx, supplyY, barZ);
  li.add(supplyBar);

  // Brass Return Bar (Ritorno)
  const returnBar = new THREE.Mesh(
    new THREE.BoxGeometry(barW, 0.02, 0.011),
    brassMat
  );
  returnBar.position.set(barCx, returnY, barZ);
  li.add(returnBar);

  // Left-side shut-off ball valves (Red supply / Blue return) + horizontal crossover stubs
  const hotDialTex = makeTempDialTexture('#ef4444', '°C', Math.PI * 1.18, maxAnisotropy);
  const coldDialTex = makeTempDialTexture('#3b82f6', '°C', Math.PI * 1.02, maxAnisotropy);

  const buildManifoldValve = (
    y: number,
    handleColor: number,
    dialTex: THREE.CanvasTexture
  ) => {
    const vx = barCx - barW / 2 - 0.016;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.026, 10),
      brassMat
    );
    body.rotation.z = Math.PI / 2;
    body.position.set(vx, y, barZ);
    li.add(body);

    // Valve lever handle
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.007, 0.004),
      new THREE.MeshStandardMaterial({ color: handleColor, roughness: 0.4 })
    );
    handle.position.set(vx, y + 0.012, barZ + 0.004);
    li.add(handle);

    // Analog °C thermometer dial on tee joint
    const dialCase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.005, 16),
      chromeMat
    );
    dialCase.rotation.x = Math.PI / 2;
    dialCase.position.set(vx - 0.002, y - 0.022, barZ + 0.003);
    li.add(dialCase);

    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.0112, 16),
      new THREE.MeshBasicMaterial({ map: dialTex })
    );
    dialFace.position.set(vx - 0.002, y - 0.022, barZ + 0.0058);
    li.add(dialFace);

    // Lateral feed tee pipe going slightly right towards the connecting grommet? No, left bar is closest to wall edge, so feed exits RIGHT side towards right panel OR enters from floor.
    // Run short stub downward to floor entry on left side too for clean piping logic
    const stub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8),
      handleColor === 0xdc2626 ? pexRedMat : pexBlueMat
    );
    stub.position.set(vx - 0.012, y - 0.02, barZ - 0.001);
    li.add(stub);
  };

  buildManifoldValve(supplyY, 0xdc2626, hotDialTex);
  buildManifoldValve(returnY, 0x2563eb, coldDialTex);

  // Right-side horizontal crossover grommets bridging inside the masonry toward Right panel
  const crossGrommetMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  for (const [gy, pipeMat] of [
    [supplyY, copperMat],
    [returnY, copperMat],
  ] as const) {
    const stub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.042, 10),
      pipeMat
    );
    stub.rotation.z = Math.PI / 2;
    stub.position.set(barCx + barW / 2 + 0.021, gy, barZ - 0.001);
    li.add(stub);

    const grommet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.006, 10),
      crossGrommetMat
    );
    grommet.rotation.z = Math.PI / 2;
    grommet.position.set(leftW / 2 - 0.02, gy, barZ - 0.001);
    li.add(grommet);
  }

  // Automatic jolly air vents on right ends of both bars + drain cock on bottom
  const jollyX = barCx + barW / 2 + 0.006;
  for (const vy of [supplyY, returnY]) {
    const vent = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.022, 10),
      brassMat
    );
    vent.position.set(jollyX, vy + 0.02, barZ);
    li.add(vent);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.005, 8),
      pexRedMat
    );
    cap.position.set(jollyX, vy + 0.032, barZ);
    li.add(cap);
  }

  // 6 Radiant Circuits: sight-glass flow meters, electrothermal actuators, red & blue PEX-a loops
  const circuitCount = 6;
  const circuitSpan = barW - 0.068;
  for (let i = 0; i < circuitCount; i++) {
    const frac = circuitCount > 1 ? i / (circuitCount - 1) : 0.5;
    const cx = barCx - circuitSpan / 2 + frac * circuitSpan;

    // Supply bar (top): sight-glass flow meter (flussimetro) with red float indicator
    const fmTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 8),
      glassMat
    );
    fmTube.position.set(cx, supplyY + 0.022, barZ);
    li.add(fmTube);

    const floatYOffset = ((i * 3) % 5) * 0.0022 - 0.004;
    const fmFloat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0038, 0.0038, 0.004, 8),
      pexRedMat
    );
    fmFloat.position.set(cx, supplyY + 0.022 + floatYOffset, barZ);
    li.add(fmFloat);

    const fmCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0062, 0.0062, 0.006, 8),
      corrBlackMat
    );
    fmCap.position.set(cx, supplyY + 0.037, barZ);
    li.add(fmCap);

    // Return bar (bottom): white electrothermal zone actuator (testina elettrotermica) with blue collar
    const actBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0092, 0.028, 10),
      actuatorWhiteMat
    );
    actBody.position.set(cx, returnY + 0.023, barZ);
    li.add(actBody);

    const actRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0096, 0.0096, 0.006, 10),
      actuatorBlueRingMat
    );
    actRing.position.set(cx, returnY + 0.013, barZ);
    li.add(actRing);

    // Thin curved actuator cable up into horizontal raceway
    const leadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, returnY + 0.037, barZ - 0.002),
      new THREE.Vector3(cx + 0.005, returnY + 0.056, barZ - 0.004),
      new THREE.Vector3(cx + 0.012, supplyY - 0.032, barZ - 0.005),
    ]);
    const lead = new THREE.Mesh(
      new THREE.TubeGeometry(leadCurve, 6, 0.0011, 5, false),
      corrGreyMat
    );
    li.add(lead);

    // Brass eurocone compression nuts below bars
    for (const nutY of [supplyY - 0.015, returnY - 0.015]) {
      const nut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, 0.009, 6),
        brassMat
      );
      nut.position.set(cx, nutY, barZ);
      li.add(nut);
    }

    // Supply PEX-a red pipe curving downward into floor entry
    const redCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, supplyY - 0.019, barZ - 0.0015),
      new THREE.Vector3(cx - 0.006, returnY + 0.006, barZ - 0.003),
      new THREE.Vector3(cx - 0.005, 0.06, barZ - 0.0025),
      new THREE.Vector3(cx - 0.004, 0.018, barZ - 0.002),
    ]);
    const redPipe = new THREE.Mesh(
      new THREE.TubeGeometry(redCurve, 10, 0.0034, 6, false),
      pexRedMat
    );
    li.add(redPipe);

    // Return PEX-a blue pipe descending beside red pipe
    const blueCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, returnY - 0.019, barZ + 0.001),
      new THREE.Vector3(cx + 0.005, returnY - 0.055, barZ + 0.0005),
      new THREE.Vector3(cx + 0.005, 0.018, barZ - 0.0005),
    ]);
    const bluePipe = new THREE.Mesh(
      new THREE.TubeGeometry(blueCurve, 8, 0.0034, 6, false),
      pexBlueMat
    );
    li.add(bluePipe);
  }

  // Horizontal mini wire channel collecting actuator leads between manifold bars
  const wireRail = new THREE.Mesh(
    new THREE.BoxGeometry(barW + 0.04, 0.009, 0.005),
    corrGreyMat
  );
  wireRail.position.set(barCx + 0.012, supplyY - 0.032, barZ - 0.005);
  li.add(wireRail);

  // =========================================================================
  // RIGHT PANEL: Insulated Risers, Magnetic Dirt Separator & Zone Wiring
  // =========================================================================
  const rightPanel = buildPanelShellAndCover(rightCx, rightBaseY, rightW, rightH);
  const ri = rightPanel.interior;

  // Main vertical insulated risers (mandata & ritorno in black Armaflex sleeves)
  const riserHotX = -rightW * 0.28;
  const riserColdX = -rightW * 0.09;
  for (const [rx, ringMat] of [
    [riserHotX, pexRedMat],
    [riserColdX, pexBlueMat],
  ] as const) {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0115, 0.0115, rightH - 0.06, 12),
      armaflexMat
    );
    sleeve.position.set(rx, rightH * 0.44, 0.006);
    ri.add(sleeve);

    // Identification color bands (red/blue)
    for (const ringY of [0.065, rightH * 0.62]) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0124, 0.0124, 0.01, 12),
        ringMat
      );
      band.position.set(rx, ringY, 0.006);
      ri.add(band);
    }
  }

  // Compact magnetic dirt separator (defangatore) on return riser
  const defY = rightH * 0.34;
  const defBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.015, 0.048, 12),
    corrBlackMat
  );
  defBody.position.set(riserColdX, defY, 0.006);
  ri.add(defBody);

  const defRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0166, 0.0166, 0.009, 12),
    brassMat
  );
  defRing.position.set(riserColdX, defY + 0.02, 0.006);
  ri.add(defRing);

  const defPurge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0045, 0.018, 8),
    brassMat
  );
  defPurge.position.set(riserColdX, defY - 0.031, 0.006);
  ri.add(defPurge);

  // Differential bypass brass bridge between risers
  const bypassY = rightH * 0.52;
  const bypass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0055, 0.0055, riserColdX - riserHotX, 8),
    brassMat
  );
  bypass.rotation.z = Math.PI / 2;
  bypass.position.set((riserHotX + riserColdX) / 2, bypassY, 0.007);
  ri.add(bypass);

  // Lateral copper stubs going LEFT into grommets (matching Left panel's crossover)
  const stubYTop = rightH * 0.72;
  const stubYBot = rightH * 0.44;
  for (const [sy, fromX] of [
    [stubYTop, riserHotX],
    [stubYBot, riserColdX],
  ] as const) {
    const targetX = -rightW / 2 + 0.019;
    const len = Math.max(0.02, fromX - targetX);
    const stub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, len, 8),
      copperMat
    );
    stub.rotation.z = Math.PI / 2;
    stub.position.set(targetX + len / 2, sy, 0.006);
    ri.add(stub);

    const grommet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0105, 0.0105, 0.006, 10),
      crossGrommetMat
    );
    grommet.rotation.z = Math.PI / 2;
    grommet.position.set(-rightW / 2 + 0.02, sy, 0.006);
    ri.add(grommet);
  }

  // Zone wiring terminal block (morsettiera cablaggio zone/termostati) on right half
  const termTex = makeTerminalBlockTexture(maxAnisotropy);
  const termBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.058, 0.009),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  termBox.position.set(rightW * 0.22, rightH * 0.66, 0.005);
  ri.add(termBox);

  const termFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.082, 0.052),
    new THREE.MeshBasicMaterial({ map: termTex })
  );
  termFace.position.set(rightW * 0.22, rightH * 0.66, 0.0098);
  ri.add(termFace);

  // Curved corrugated thermostat conduits (corrugati nero, grigio, blu) echoing Camera Maurizio box
  const conduits: Array<{ pts: [number, number, number][]; mat: THREE.Material; r: number }> = [
    {
      mat: corrBlackMat,
      r: 0.006,
      pts: [
        [rightW * 0.14, 0.022, 0.005],
        [rightW * 0.12, 0.095, 0.006],
        [rightW * 0.16, rightH * 0.56, 0.005],
      ],
    },
    {
      mat: corrGreyMat,
      r: 0.0055,
      pts: [
        [rightW * 0.24, 0.022, 0.004],
        [rightW * 0.26, 0.09, 0.005],
        [rightW * 0.22, rightH * 0.56, 0.005],
      ],
    },
    {
      mat: corrBlueMat,
      r: 0.0052,
      pts: [
        [rightW * 0.34, 0.022, 0.005],
        [rightW * 0.36, 0.12, 0.006],
        [rightW * 0.29, rightH * 0.56, 0.005],
      ],
    },
  ];
  for (const c of conduits) {
    const curve = new THREE.CatmullRomCurve3(
      c.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 12, c.r, 7, false),
      c.mat
    );
    ri.add(tube);
  }

  return {
    group,
    coverRigs,
    clickMeshes,
    highlightMeshes,
    highlightMats,
  };
}
