import * as THREE from 'three';

function makeTreeOfLifeTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 580;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Textured silver-grey impasto background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#cfd2d6');
    bg.addColorStop(0.55, '#dfe1e4');
    bg.addColorStop(0.84, '#b8b6b3');
    bg.addColorStop(1, '#8d8781');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft radial halo behind tree canopy
    const halo = ctx.createRadialGradient(w * 0.52, h * 0.42, 20, w * 0.52, h * 0.42, 230);
    halo.addColorStop(0, 'rgba(255,255,255,0.68)');
    halo.addColorStop(0.6, 'rgba(240,240,242,0.22)');
    halo.addColorStop(1, 'rgba(180,180,185,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal impasto palette-knife streaks
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 220; i++) {
      const rx = rand() * w;
      const ry = rand() * h;
      const rw = 20 + rand() * 85;
      const rh = 2 + rand() * 8;
      const shade = Math.floor(170 + rand() * 80);
      ctx.fillStyle = `rgba(${shade},${shade},${shade + 2},${0.08 + rand() * 0.14})`;
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Horizon / textured ground ripple
    ctx.strokeStyle = 'rgba(72,66,60,0.45)';
    ctx.lineWidth = 2;
    for (let ri = 0; ri < 4; ri++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.825, 58 + ri * 28, 10 + ri * 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Trunk & main roots
    ctx.strokeStyle = '#3b3733';
    ctx.lineCap = 'round';
    ctx.fillStyle = '#3f3a35';
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.825);
    ctx.quadraticCurveTo(w * 0.505, h * 0.72, w * 0.508, h * 0.52);
    ctx.lineTo(w * 0.532, h * 0.52);
    ctx.quadraticCurveTo(w * 0.535, h * 0.72, w * 0.60, h * 0.825);
    ctx.closePath();
    ctx.fill();

    // Branch network
    const drawBranch = (x: number, y: number, ang: number, len: number, thick: number, depth: number) => {
      if (depth <= 0 || len < 10) return;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      ctx.strokeStyle = depth > 2 ? '#4a4540' : '#6c665f';
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      drawBranch(x2, y2, ang - 0.34 - rand() * 0.22, len * (0.68 + rand() * 0.1), thick * 0.66, depth - 1);
      drawBranch(x2, y2, ang + 0.30 + rand() * 0.24, len * (0.68 + rand() * 0.1), thick * 0.66, depth - 1);
      if (depth === 3) {
        drawBranch(x2, y2, ang + (rand() - 0.5) * 0.25, len * 0.72, thick * 0.58, depth - 1);
      }
    };
    drawBranch(w * 0.52, h * 0.56, -Math.PI / 2 - 0.48, 86, 6.5, 4);
    drawBranch(w * 0.52, h * 0.55, -Math.PI / 2 - 0.14, 98, 7.5, 4);
    drawBranch(w * 0.52, h * 0.55, -Math.PI / 2 + 0.20, 94, 7.0, 4);
    drawBranch(w * 0.52, h * 0.56, -Math.PI / 2 + 0.52, 82, 6.0, 4);

    // Metallic white/silver/taupe textured canopy blossoms
    const palette = ['#f7f7f7', '#e5e7eb', '#d1d5db', '#9ca3af', '#6b6560', '#c4beb7', '#ffffff'];
    for (let i = 0; i < 650; i++) {
      const theta = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand());
      const bx = w * 0.52 + Math.cos(theta) * rad * 185;
      const by = h * 0.405 + Math.sin(theta) * rad * 165;
      const br = 2.2 + rand() * 5.8;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.globalAlpha = 0.65 + rand() * 0.35;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      if (rand() > 0.65) {
        ctx.fillStyle = 'rgba(40,36,33,0.45)';
        ctx.beginPath();
        ctx.arc(bx + 1.5, by + 2, br * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function makeAlarmKeypadTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 168;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f1f3f5';
    ctx.fillRect(0, 0, w, h);

    // Subtle bezel line
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Green backlit LCD display
    ctx.fillStyle = '#c8d9b8';
    ctx.fillRect(36, 20, 152, 42);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 20, 152, 42);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('INSERITO', 48, 45);

    // Small status LEDs right of LCD
    for (const [ly, lc] of [
      [29, '#22c55e'],
      [43, '#cbd5e1'],
      [57, '#cbd5e1'],
    ] as const) {
      ctx.fillStyle = lc;
      ctx.beginPath();
      ctx.arc(210, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Numeric keypad buttons (4 rows x 3 cols)
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 11px system-ui, sans-serif';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const bx = 56 + c * 38;
        const by = 82 + r * 21;
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx - 13, by - 7, 26, 14, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.fillText(keys[r * 3 + c], bx, by + 0.5);
      }
    }

    // Side function buttons on right
    for (let r = 0; r < 4; r++) {
      const bx = 186;
      const by = 82 + r * 21;
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx - 11, by - 7, 22, 14, 5);
      ctx.fill();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function makeVmc4ButtonTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 192;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Outer square frame
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, s - 8, s - 8);

    // Inner recessed controller bezel
    const m = 34;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(m, m, s - m * 2, s - m * 2);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(m, m, s - m * 2, s - m * 2);

    // 4 clickable quadrant buttons
    const q = (s - m * 2 - 12) / 2;
    const labels = ['▲', '⇄', '○', '▼'];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px system-ui, sans-serif';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const qx = m + 4 + c * (q + 4);
        const qy = m + 4 + r * (q + 4);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(qx, qy, q, q);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(qx, qy, q, q);
        ctx.fillStyle = '#475569';
        ctx.fillText(labels[r * 2 + c], qx + q / 2, qy + q / 2 + 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

/**
 * Large textured silver/white Tree-of-Life canvas painting mounted on the West wall
 * of Corridoio directly above the large dehumidifier grille.
 */
export function buildCorridoioTreePainting3D(maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const paintW = 0.92; // along Z (5.46 .. 6.38)
  const paintH = 1.06; // along Y (1.12 .. 2.18)
  const paintD = 0.036; // extrusion along +X into corridor

  const canvasTex = makeTreeOfLifeTexture(maxAnisotropy);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xc2c4c7,
    roughness: 0.78,
    metalness: 0.06,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: canvasTex,
    roughness: 0.62,
    metalness: 0.14,
  });

  // Box faces: +X (front facing corridor), -X (wall back), +Y, -Y, +Z, -Z
  const painting = new THREE.Mesh(
    new THREE.BoxGeometry(paintD, paintH, paintW),
    [frontMat, edgeMat, edgeMat, edgeMat, edgeMat, edgeMat]
  );
  painting.position.set(paintD / 2, 1.12 + paintH / 2, 5.92);
  g.add(painting);
  return g;
}

/**
 * Corridor West wall electrical controls stacked near the sliding entrance door (z ≈ 6.86):
 *  - Alarm keypad (tastierino allarme) at y = 1.50
 *  - Mechanical ventilation (VMC) 4-quadrant square controller at y = 1.31
 *  - 3-gang white light switch plate at y = 1.03
 *  - Low wall outlet + plug-in diffuser at y = 0.28
 */
export function buildCorridoioWallControls3D(maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const zPos = 6.86;
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.36 });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 });

  // 1. Alarm keypad (tastierino allarme)
  const alarmTex = makeAlarmKeypadTexture(maxAnisotropy);
  const alarmFrontMat = new THREE.MeshStandardMaterial({ map: alarmTex, roughness: 0.35 });
  const alarm = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.098, 0.148),
    [alarmFrontMat, sideMat, sideMat, sideMat, sideMat, sideMat]
  );
  alarm.position.set(0.013, 1.50, zPos);
  g.add(alarm);

  // 2. VMC 4-quadrant square controller (ventilazione meccanica)
  const vmcTex = makeVmc4ButtonTexture(maxAnisotropy);
  const vmcFrontMat = new THREE.MeshStandardMaterial({ map: vmcTex, roughness: 0.34 });
  const vmc = new THREE.Mesh(
    new THREE.BoxGeometry(0.011, 0.096, 0.096),
    [vmcFrontMat, sideMat, sideMat, sideMat, sideMat, sideMat]
  );
  vmc.position.set(0.0055, 1.31, zPos);
  g.add(vmc);

  // 3. Light switch plate (3-gang horizontal white BTicino)
  const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.078, 0.118), whiteMat);
  switchPlate.position.set(0.004, 1.03, zPos);
  g.add(switchPlate);
  for (const dz of [-0.032, 0, 0.032]) {
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.044, 0.028),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    rocker.position.set(0.009, 1.03, zPos + dz);
    g.add(rocker);
  }

  // 4. Low wall outlet + small white plug-in diffuser near baseboard
  const lowOutlet = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.076, 0.116), whiteMat);
  lowOutlet.position.set(0.004, 0.28, zPos);
  g.add(lowOutlet);
  const diffuser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.022, 0.068, 12),
    whiteMat
  );
  diffuser.position.set(0.038, 0.295, zPos - 0.018);
  g.add(diffuser);
  const diffuserCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.022, 0.014, 12),
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.55 })
  );
  diffuserCap.position.set(0.038, 0.335, zPos - 0.018);
  g.add(diffuserCap);

  return g;
}
