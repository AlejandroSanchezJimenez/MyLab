import * as THREE from 'three';

export interface TunerCarSpec {
  id: string;
  name: string;
  subtitle: string;
  bodyColor: string;
  vinylColor?: string;
  rimColor: string;
  underglowColor: number;
  hasRoofScoop?: boolean;
  stats: {
    power: string;
    torque: string;
    zeroToHundred: string;
    engine: string;
    topSpeed: string;
  };
}

export const TUNER_CARS: TunerCarSpec[] = [
  {
    id: 'skyline-r34',
    name: 'NISSAN SKYLINE GT-R R34',
    subtitle: '2 FAST 2 FURIOUS // DYNO TUNED',
    bodyColor: '#cbd5e1',
    vinylColor: '#0055ff',
    rimColor: '#94a3b8',
    underglowColor: 0x0088ff,
    stats: {
      power: '720 HP @ 8,500 RPM',
      torque: '690 NM',
      zeroToHundred: '2.8 SEC',
      engine: '2.6L RB26DETT TWIN-TURBO I6',
      topSpeed: '335 KM/H',
    },
  },
  {
    id: 'charger-toretto',
    name: '1970 DODGE CHARGER R/T',
    subtitle: "TORETTO // 900 HP BLOWN HEMI",
    bodyColor: '#0b0d11',
    rimColor: '#e2e8f0',
    underglowColor: 0xff2a1a,
    stats: {
      power: '900 HP @ 7,200 RPM',
      torque: '1,020 NM',
      zeroToHundred: '2.3 SEC',
      engine: '426 HEMI V8 + SUPERCHARGER',
      topSpeed: '330 KM/H',
    },
  },
  {
    id: 'rx7-veilside',
    name: 'MAZDA RX-7 VEILSIDE',
    subtitle: 'HAN // TOKYO DRIFT FORTUNE',
    bodyColor: '#ea580c',
    vinylColor: '#0c0e12',
    rimColor: '#dbe4ef',
    underglowColor: 0xff5a00,
    hasRoofScoop: false,
    stats: {
      power: '560 HP @ 9,200 RPM',
      torque: '480 NM',
      zeroToHundred: '3.2 SEC',
      engine: '1.3L 13B-REW TWIN-ROTOR TURBO',
      topSpeed: '316 KM/H',
    },
  },
];

function createSideVinylTexture(bodyColor: string, vinylColor?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, 512, 256);

  if (vinylColor) {
    // Aggressive NFS Underground tribal/racing slash along the side
    ctx.fillStyle = vinylColor;
    ctx.beginPath();
    ctx.moveTo(60, 220);
    ctx.lineTo(290, 130);
    ctx.lineTo(445, 70);
    ctx.lineTo(470, 95);
    ctx.lineTo(310, 175);
    ctx.lineTo(130, 235);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(150, 238);
    ctx.lineTo(340, 165);
    ctx.lineTo(485, 115);
    ctx.lineTo(495, 132);
    ctx.lineTo(355, 195);
    ctx.lineTo(210, 244);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function buildTunerWheel(rimMat: THREE.Material, tireMat: THREE.Material, caliperMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 28);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.rotation.z = Math.PI / 2;
  g.add(tire);

  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.245, 24);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.z = Math.PI / 2;
  g.add(rim);

  // 6-spoke tuner star
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spokeGeo = new THREE.BoxGeometry(0.252, 0.39, 0.035);
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = a;
    g.add(spoke);
  }

  // Brake caliper peeking through
  const calGeo = new THREE.BoxGeometry(0.06, 0.11, 0.08);
  const cal = new THREE.Mesh(calGeo, caliperMat);
  cal.position.set(0.06, 0.06, -0.09);
  g.add(cal);

  return g;
}

export interface TunerCarInstance {
  root: THREE.Group;
  bodyMaterials: THREE.MeshPhysicalMaterial[];
  underglowMesh: THREE.Mesh;
  underglowLight: THREE.PointLight;
}

/**
 * Normalizes ExtrudeGeometry UVs into [0, 1] along the profile's X (length) and Y (height)
 * so side liveries map 1:1 edge-to-edge without tiling.
 */
function normalizeExtrudeUVs(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanX = Math.max(1e-5, maxX - minX);
  const spanY = Math.max(1e-5, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - minX) / spanX, (pos.getY(i) - minY) / spanY);
  }
  uv.needsUpdate = true;
}

function createR34SideTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Metallic Silver base
  ctx.fillStyle = '#c0c7d1';
  ctx.fillRect(0, 0, 512, 256);

  // Iconic 2F2F diagonal Bayside Blue stripes along lower rocker & rear quarter
  ctx.fillStyle = '#1d63c6';
  for (let i = 0; i < 11; i++) {
    const x = 155 + i * 28;
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + 15, 256);
    ctx.lineTo(x + 95, 130 + (10 - i) * 6);
    ctx.lineTo(x + 80, 130 + (10 - i) * 6);
    ctx.closePath();
    ctx.fill();
  }

  // Front fender NX / K&N decals
  ctx.fillStyle = '#113a78';
  ctx.fillRect(42, 185, 34, 14);
  ctx.fillRect(42, 204, 34, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createR34HoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c0c7d1';
  ctx.fillRect(0, 0, 512, 512);

  // Twin Bayside Blue racing stripes down the center
  ctx.fillStyle = '#1d63c6';
  ctx.fillRect(178, 0, 66, 512);
  ctx.fillRect(268, 0, 66, 512);

  // Stacked blue sponsor logos on left side of hood (HKS, JBL, Sparco, etc.)
  const sponsors = ['HKS', 'NOPI', 'JBL', 'AEM', 'sparco'];
  ctx.fillStyle = '#184fa3';
  ctx.font = '900 22px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'center';
  sponsors.forEach((s, i) => {
    ctx.fillText(s, 398, 95 + i * 74);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function buildSkylineR34(spec: TunerCarSpec): TunerCarInstance {
  const root = new THREE.Group();

  const sideMat = new THREE.MeshPhysicalMaterial({
    map: createR34SideTexture(),
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 0.75,
  });

  const hoodMat = new THREE.MeshPhysicalMaterial({
    map: createR34HoodTexture(),
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 0.75,
  });

  const silverMat = new THREE.MeshPhysicalMaterial({
    color: 0xc0c7d1,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 0.75,
  });

  const baysideBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d63c6,
    roughness: 0.25,
    metalness: 0.45,
    clearcoat: 0.75,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b101b,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 0.9,
  });

  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.35, metalness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.82, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4dce6, metalness: 0.9, roughness: 0.18 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.5 });

  // Squared-off muscular R34 coupe profile
  const profile = new THREE.Shape();
  profile.moveTo(-2.12, 0.22); // Rear bumper bottom
  profile.lineTo(2.14, 0.18);  // C-West front lip bottom
  profile.lineTo(2.18, 0.46);  // Front nose
  profile.lineTo(2.04, 0.62);  // Flat hood front
  profile.lineTo(0.86, 0.74);  // Windshield base
  profile.lineTo(0.24, 1.15);  // Roof front
  profile.lineTo(-0.78, 1.14); // Roof rear
  profile.lineTo(-1.46, 0.76); // Trunk base
  profile.lineTo(-2.10, 0.74); // Flat R34 rear decklid
  profile.lineTo(-2.14, 0.32); // Rear bumper
  profile.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.68,
    bevelEnabled: true,
    bevelSize: 0.07,
    bevelThickness: 0.07,
    bevelSegments: 3,
  });
  bodyGeo.center();
  normalizeExtrudeUVs(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, sideMat);
  // -PI/2 maps +X (front of profile) to +Z (forward) and -X (rear) to -Z (backward)
  bodyMesh.rotation.y = -Math.PI / 2;
  bodyMesh.position.y = 0.66;
  root.add(bodyMesh);

  // Side Mirrors (Silver aerodynamic housings)
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.05), silverMat);
    stalk.position.set(side * 0.90, 0.80, 0.64);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.11), silverMat);
    housing.position.set(side * 0.98, 0.82, 0.62);
    root.add(stalk, housing);
  }

  // Hood, Roof & Trunk twin Bayside Blue stripes overlay (positioned cleanly above beveled surface)
  const hoodOverlay = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.02, 1.18), hoodMat);
  hoodOverlay.position.set(0, 0.785, 1.44);
  hoodOverlay.rotation.x = 0.095;
  root.add(hoodOverlay);

  const roofOverlay = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.02, 1.02), hoodMat);
  roofOverlay.position.set(0, 1.23, -0.26);
  root.add(roofOverlay);

  const trunkOverlay = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.02, 0.62), hoodMat);
  trunkOverlay.position.set(0, 0.825, -1.78);
  root.add(trunkOverlay);

  // Blue C-West front bumper center nose strip & intercooler
  const noseStrip = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.28, 0.06), baysideBlueMat);
  noseStrip.position.set(0, 0.41, 2.16);
  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.20, 0.06), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.35 }));
  intercooler.position.set(0, 0.31, 2.15);
  root.add(noseStrip, intercooler);

  // Tinted Cabin + Blue Sparco Bucket Seat visible inside
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.38, 1.72), glassMat);
  cabin.position.set(0, 0.94, -0.24);
  root.add(cabin);

  // Signature Bayside Blue Aluminum GT Wing (matching reference photo!)
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.045, 0.28), baysideBlueMat);
  wingBlade.position.set(0, 1.16, -1.96);
  wingBlade.rotation.x = 0.14;
  root.add(wingBlade);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.14), carbonMat);
    strut.position.set(side * 0.54, 0.96, -1.94);

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.36), baysideBlueMat);
    endplate.position.set(side * 0.94, 1.14, -1.96);
    root.add(strut, endplate);
  }

  // R34 Headlights + Amber Bumper Turn Signals
  const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.05), headMat);
    hl.position.set(side * 0.60, 0.56, 2.16);
    const turn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.05), amberMat);
    turn.position.set(side * 0.64, 0.42, 2.16);
    root.add(hl, turn);
  }

  // Iconic R34 Quad Round Taillights (4 glowing red rings!)
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1122 });
  for (const tx of [-0.66, -0.44, 0.44, 0.66]) {
    const r = Math.abs(tx) > 0.55 ? 0.078 : 0.062;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 10, 24), tailMat);
    ring.position.set(tx, 0.62, -2.14);
    root.add(ring);
  }

  // 4 HRE-style 6-spoke Deep-Dish Wheels
  const wheelCoords: [number, number, number, number][] = [
    [-0.86, 0.32, 1.32, 1],
    [0.86, 0.32, 1.32, -1],
    [-0.88, 0.32, -1.28, 1],
    [0.88, 0.32, -1.28, -1],
  ];
  for (const [wx, wy, wz, dir] of wheelCoords) {
    const w = buildTunerWheel(rimMat, tireMat, caliperMat);
    w.position.set(wx, wy, wz);
    if (dir < 0) w.rotation.y = Math.PI;
    root.add(w);
  }

  // Blue Underglow
  const glowMat = new THREE.MeshBasicMaterial({
    color: spec.underglowColor,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.5), glowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.02;
  root.add(underglowMesh);

  const underglowLight = new THREE.PointLight(spec.underglowColor, 5, 5.5);
  underglowLight.position.set(0, 0.25, 0);
  root.add(underglowLight);

  return {
    root,
    bodyMaterials: [sideMat, silverMat, hoodMat],
    underglowMesh,
    underglowLight,
  };
}

function buildDodgeCharger(spec: TunerCarSpec): TunerCarInstance {
  const root = new THREE.Group();

  const blackGlossMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0d11,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.12,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 0.9,
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.85, metalness: 0.05 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.5 });

  // Classic 1970 Muscle Car Profile (long hood, fastback C-pillar, flat rear deck)
  const profile = new THREE.Shape();
  profile.moveTo(-2.22, 0.24); // Rear bumper bottom
  profile.lineTo(2.22, 0.24);  // Front bumper bottom
  profile.lineTo(2.26, 0.52);  // Front grille face
  profile.lineTo(2.16, 0.66);  // Long flat hood tip
  profile.lineTo(0.84, 0.74);  // Windshield base
  profile.lineTo(0.28, 1.13);  // Roof front
  profile.lineTo(-0.82, 1.12); // Roof rear
  profile.lineTo(-1.58, 0.76); // Fastback rear glass
  profile.lineTo(-2.22, 0.72); // Long Charger trunk
  profile.lineTo(-2.26, 0.34); // Rear tail panel
  profile.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.74,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.06,
    bevelSegments: 3,
  });
  bodyGeo.center();
  const bodyMesh = new THREE.Mesh(bodyGeo, blackGlossMat);
  bodyMesh.rotation.y = -Math.PI / 2;
  bodyMesh.position.y = 0.66;
  root.add(bodyMesh);

  // Tinted Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.36, 1.75), glassMat);
  cabin.position.set(0, 0.94, -0.26);
  root.add(cabin);

  // Chrome Front & Rear Bumpers + Recessed Grille Frame
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.11, 0.12), chromeMat);
  frontBumper.position.set(0, 0.28, 2.26);
  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.26, 0.06), chromeMat);
  grilleFrame.position.set(0, 0.48, 2.24);
  const grilleCore = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.19, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.6 })
  );
  grilleCore.position.set(0, 0.48, 2.25);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.12, 0.12), chromeMat);
  rearBumper.position.set(0, 0.30, -2.26);
  root.add(frontBumper, grilleFrame, grilleCore, rearBumper);

  // 4 Round Muscle Headlights inside Front Grille + Amber Side Markers
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  for (const hx of [-0.66, -0.46, 0.46, 0.66]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.04, 16), hlMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 0.48, 2.27);
    root.add(hl);
  }
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  for (const side of [-1, 1]) {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.14), amberMat);
    marker.position.set(side * 0.93, 0.42, 1.92);
    root.add(marker);
  }

  // Full-width 1970 Charger Red Taillight Bar
  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.11, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xff1122 })
  );
  tailBar.position.set(0, 0.56, -2.25);
  root.add(tailBar);

  // SIGNATURE CHROME SUPERCHARGER / BLOWER + 3-PORT BUG CATCHER SCOOP!
  const blowerBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.56), chromeMat);
  blowerBase.position.set(0, 0.86, 1.38);
  const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 18), chromeMat);
  pulley.rotation.x = Math.PI / 2;
  pulley.position.set(0, 0.84, 1.69);
  const scoopBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.42), chromeMat);
  scoopBody.position.set(0, 1.07, 1.38);
  root.add(blowerBase, pulley, scoopBody);

  // 3 Glowing Red Butterfly Intake Valves on top of Blower
  const valveMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  for (const vx of [-0.14, 0, 0.14]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16), valveMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(vx, 1.07, 1.59);
    root.add(ring);
  }

  // Chrome Side Mirrors
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 0.04), chromeMat);
    stalk.position.set(side * 0.92, 0.80, 0.62);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.09), chromeMat);
    housing.position.set(side * 0.99, 0.82, 0.60);
    root.add(stalk, housing);
  }

  // Classic Chrome Muscle Wheels (with fatter rear drag tires)
  const wheelCoords: [number, number, number, number, number][] = [
    [-0.88, 0.32, 1.38, 1, 1.0],
    [0.88, 0.32, 1.38, -1, 1.0],
    [-0.90, 0.34, -1.32, 1, 1.12],
    [0.90, 0.34, -1.32, -1, 1.12],
  ];
  for (const [wx, wy, wz, dir, sc] of wheelCoords) {
    const w = buildTunerWheel(chromeMat, tireMat, caliperMat);
    w.position.set(wx, wy, wz);
    w.scale.set(sc, sc, sc);
    if (dir < 0) w.rotation.y = Math.PI;
    root.add(w);
  }

  // Subtle Red Underglow
  const glowMat = new THREE.MeshBasicMaterial({
    color: spec.underglowColor,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.6), glowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.02;
  root.add(underglowMesh);

  const underglowLight = new THREE.PointLight(spec.underglowColor, 4.5, 5.5);
  underglowLight.position.set(0, 0.25, 0);
  root.add(underglowLight);

  return {
    root,
    bodyMaterials: [blackGlossMat],
    underglowMesh,
    underglowLight,
  };
}

function createRx7SideTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Iconic VeilSide Burnt Orange base
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 512, 256);

  // Signature Black VeilSide door scoop/scallop tapering toward front fender
  ctx.fillStyle = '#0c0e12';
  ctx.beginPath();
  ctx.moveTo(155, 195); // Rear quarter edge
  ctx.lineTo(155, 130);
  ctx.lineTo(315, 148);
  ctx.lineTo(325, 212);
  ctx.closePath();
  ctx.fill();

  // Black lower front splitter lip & rear diffuser
  ctx.fillRect(420, 224, 92, 32);
  ctx.fillRect(0, 220, 85, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function buildRx7Veilside(spec: TunerCarSpec): TunerCarInstance {
  const root = new THREE.Group();

  const sideMat = new THREE.MeshPhysicalMaterial({
    map: createRx7SideTexture(),
    roughness: 0.2,
    metalness: 0.38,
    clearcoat: 0.88,
  });

  const orangeMat = new THREE.MeshPhysicalMaterial({
    color: 0xea580c,
    roughness: 0.2,
    metalness: 0.38,
    clearcoat: 0.88,
  });

  const blackGlossMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c0e12,
    roughness: 0.18,
    metalness: 0.4,
    clearcoat: 0.9,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 0.9,
  });

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ef, metalness: 0.94, roughness: 0.14 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.82, metalness: 0.05 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.5 });

  // Sleek low-slung VeilSide Fortune widebody profile
  const profile = new THREE.Shape();
  profile.moveTo(-2.06, 0.20); // Rear diffuser
  profile.lineTo(2.12, 0.17);  // Front splitter
  profile.lineTo(2.16, 0.38);  // Low nose
  profile.lineTo(1.92, 0.56);  // Swooping hood
  profile.lineTo(0.84, 0.72);  // Windshield base
  profile.lineTo(0.14, 1.09);  // Low roofline
  profile.lineTo(-0.72, 1.08); // Roof rear
  profile.lineTo(-1.66, 0.76); // Fastback glass
  profile.lineTo(-2.06, 0.68); // Rear deck
  profile.lineTo(-2.10, 0.32);
  profile.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.72,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 4,
  });
  bodyGeo.center();
  normalizeExtrudeUVs(bodyGeo);
  const bodyMesh = new THREE.Mesh(bodyGeo, sideMat);
  bodyMesh.rotation.y = -Math.PI / 2;
  bodyMesh.position.y = 0.64;
  root.add(bodyMesh);

  // Center Black Hood, Black Roof & Black Front Nose Center (iconic VeilSide two-tone!)
  const blackHood = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 1.18), blackGlossMat);
  blackHood.position.set(0, 0.725, 1.44);
  blackHood.rotation.x = 0.14;

  const blackNose = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.32, 0.10), blackGlossMat);
  blackNose.position.set(0, 0.36, 2.16);

  const blackRoof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.03, 1.02), blackGlossMat);
  blackRoof.position.set(0, 1.16, -0.28);
  root.add(blackHood, blackNose, blackRoof);

  // Tinted Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.72), glassMat);
  cabin.position.set(0, 0.92, -0.22);
  root.add(cabin);

  // Orange Side Mirrors (matching Han's RX-7)
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.04), orangeMat);
    stalk.position.set(side * 0.90, 0.78, 0.64);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.085, 0.10), orangeMat);
    housing.position.set(side * 0.98, 0.80, 0.62);
    root.add(stalk, housing);
  }

  // Gloss Black VeilSide Rear GT Wing
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.04, 0.28), blackGlossMat);
  wingBlade.position.set(0, 1.12, -1.94);
  wingBlade.rotation.x = 0.14;
  root.add(wingBlade);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.14), blackGlossMat);
    strut.position.set(side * 0.56, 0.94, -1.92);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.34), blackGlossMat);
    endplate.position.set(side * 0.93, 1.11, -1.94);
    root.add(strut, endplate);
  }

  // VeilSide Projector Headlights & Sleek Taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1a2e });
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.06), headMat);
    hl.position.set(side * 0.64, 0.50, 2.12);
    hl.rotation.y = side * -0.22;

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.05), tailMat);
    tl.position.set(side * 0.56, 0.60, -2.14);
    root.add(hl, tl);
  }

  // 4 Deep-Dish Chrome 5-Spoke Wheels
  const wheelCoords: [number, number, number, number][] = [
    [-0.88, 0.32, 1.30, 1],
    [0.88, 0.32, 1.30, -1],
    [-0.90, 0.32, -1.26, 1],
    [0.90, 0.32, -1.26, -1],
  ];
  for (const [wx, wy, wz, dir] of wheelCoords) {
    const w = buildTunerWheel(chromeMat, tireMat, caliperMat);
    w.position.set(wx, wy, wz);
    if (dir < 0) w.rotation.y = Math.PI;
    root.add(w);
  }

  // Orange Underglow
  const glowMat = new THREE.MeshBasicMaterial({
    color: spec.underglowColor,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.4), glowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.02;
  root.add(underglowMesh);

  const underglowLight = new THREE.PointLight(spec.underglowColor, 5, 5.5);
  underglowLight.position.set(0, 0.25, 0);
  root.add(underglowLight);

  return {
    root,
    bodyMaterials: [sideMat, orangeMat, blackGlossMat],
    underglowMesh,
    underglowLight,
  };
}

/**
 * Builds a sculpted JDM Widebody Tuner Coupe (forward: +Z, up: +Y).
 */
export function buildTunerCar(spec: TunerCarSpec): TunerCarInstance {
  if (spec.id === 'skyline-r34') {
    return buildSkylineR34(spec);
  }
  if (spec.id === 'charger-toretto') {
    return buildDodgeCharger(spec);
  }
  if (spec.id === 'rx7-veilside') {
    return buildRx7Veilside(spec);
  }
  const root = new THREE.Group();

  const liveryTex = createSideVinylTexture(spec.bodyColor, spec.vinylColor);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const solidBodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.bodyColor),
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b101b,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 0.9,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.35,
    metalness: 0.45,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161b,
    roughness: 0.82,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.rimColor),
    metalness: 0.88,
    roughness: 0.2,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xff1e38,
    roughness: 0.3,
    metalness: 0.5,
  });

  // 1. Main Sculpted Coupe Body Profile (Extruded along X, centered at X=0)
  const profile = new THREE.Shape();
  profile.moveTo(-2.05, 0.22); // Rear bumper bottom
  profile.lineTo(2.08, 0.20);  // Front splitter bottom
  profile.lineTo(2.14, 0.38);  // Front bumper lip
  profile.lineTo(1.96, 0.56);  // Hood front
  profile.lineTo(0.88, 0.72);  // Base of windshield
  profile.lineTo(0.18, 1.12);  // Roof front
  profile.lineTo(-0.72, 1.10); // Roof rear
  profile.lineTo(-1.68, 0.78); // Fastback rear glass
  profile.lineTo(-2.06, 0.68); // Rear decklid
  profile.lineTo(-2.12, 0.35); // Rear diffuser
  profile.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.66,
    bevelEnabled: true,
    bevelSize: 0.09,
    bevelThickness: 0.09,
    bevelSegments: 4,
  });
  bodyGeo.center();
  normalizeExtrudeUVs(bodyGeo);
  // -PI/2 maps +X (front of profile) to +Z (forward)
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.rotation.y = -Math.PI / 2;
  bodyMesh.position.y = 0.66;
  root.add(bodyMesh);

  // Side Mirrors
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.05), solidBodyMat);
    stalk.position.set(side * 0.90, 0.80, 0.64);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.11), solidBodyMat);
    housing.position.set(side * 0.98, 0.82, 0.62);
    root.add(stalk, housing);
  }

  // 2. Widebody Fender Flares (4 corners)
  const flarePositions: [number, number, number][] = [
    [-0.86, 0.36, 1.28],
    [0.86, 0.36, 1.28],
    [-0.88, 0.36, -1.25],
    [0.88, 0.36, -1.25],
  ];
  for (const [fx, fy, fz] of flarePositions) {
    const flareGeo = new THREE.BoxGeometry(0.18, 0.32, 0.76);
    const flare = new THREE.Mesh(flareGeo, solidBodyMat);
    flare.position.set(fx, fy, fz);
    root.add(flare);
  }

  // 3. Tinted Greenhouse / Windshield & Side Windows
  const cabinGeo = new THREE.BoxGeometry(1.42, 0.36, 1.75);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 0.94, -0.18);
  root.add(cabin);

  // Front Hood Vents + Intercooler Grille
  const grilleGeo = new THREE.BoxGeometry(1.12, 0.19, 0.08);
  const grille = new THREE.Mesh(grilleGeo, carbonMat);
  grille.position.set(0, 0.31, 2.13);
  root.add(grille);

  const splitterGeo = new THREE.BoxGeometry(1.88, 0.04, 0.24);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.19, 2.08);
  root.add(splitter);

  if (spec.hasRoofScoop) {
    const scoopGeo = new THREE.BoxGeometry(0.32, 0.09, 0.42);
    const scoop = new THREE.Mesh(scoopGeo, solidBodyMat);
    scoop.position.set(0, 1.18, -0.18);
    root.add(scoop);
  }

  // 4. Aggressive Carbon GT Rear Wing
  const wingBladeGeo = new THREE.BoxGeometry(1.86, 0.04, 0.28);
  const wingBlade = new THREE.Mesh(wingBladeGeo, carbonMat);
  wingBlade.position.set(0, 1.12, -1.92);
  wingBlade.rotation.x = 0.14;
  root.add(wingBlade);

  for (const side of [-1, 1]) {
    const strutGeo = new THREE.BoxGeometry(0.04, 0.32, 0.14);
    const strut = new THREE.Mesh(strutGeo, carbonMat);
    strut.position.set(side * 0.56, 0.94, -1.9);

    const endplateGeo = new THREE.BoxGeometry(0.03, 0.16, 0.34);
    const endplate = new THREE.Mesh(endplateGeo, solidBodyMat);
    endplate.position.set(side * 0.93, 1.12, -1.92);
    root.add(strut, endplate);
  }

  // 5. Glowing Xenon Headlights & LED Taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1a2e });
  for (const side of [-1, 1]) {
    const hlGeo = new THREE.BoxGeometry(0.34, 0.07, 0.06);
    const hl = new THREE.Mesh(hlGeo, headMat);
    hl.position.set(side * 0.62, 0.52, 2.12);
    hl.rotation.y = side * -0.18;

    const tlGeo = new THREE.BoxGeometry(0.42, 0.08, 0.05);
    const tl = new THREE.Mesh(tlGeo, tailMat);
    tl.position.set(side * 0.58, 0.62, -2.11);
    root.add(hl, tl);
  }

  // 6. 4 Deep-Dish Tuner Wheels
  const wheelCoords: [number, number, number, number][] = [
    [-0.86, 0.32, 1.28, 1],
    [0.86, 0.32, 1.28, -1],
    [-0.88, 0.32, -1.25, 1],
    [0.88, 0.32, -1.25, -1],
  ];
  for (const [wx, wy, wz, dir] of wheelCoords) {
    const w = buildTunerWheel(rimMat, tireMat, caliperMat);
    w.position.set(wx, wy, wz);
    if (dir < 0) w.rotation.y = Math.PI;
    root.add(w);
  }

  // 7. NFS Underground Neon Underglow
  const glowGeo = new THREE.PlaneGeometry(2.3, 4.4);
  const glowMat = new THREE.MeshBasicMaterial({
    color: spec.underglowColor,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(glowGeo, glowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.02;
  root.add(underglowMesh);

  const underglowLight = new THREE.PointLight(spec.underglowColor, 6, 5.5);
  underglowLight.position.set(0, 0.25, 0);
  root.add(underglowLight);

  return {
    root,
    bodyMaterials: [bodyMat, solidBodyMat],
    underglowMesh,
    underglowLight,
  };
}
