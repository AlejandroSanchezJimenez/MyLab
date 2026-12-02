import * as THREE from 'three';

function createVogeSilverTankTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Satin Metallic Silver-Grey base matching the reference photo
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#9aa1ab');
  grad.addColorStop(0.5, '#7c838d');
  grad.addColorStop(1, '#5d636d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle dark crease line + VOGE emblem
  ctx.fillStyle = 'rgba(20, 24, 30, 0.35)';
  ctx.fillRect(0, 146, 512, 4);

  ctx.fillStyle = '#1e242d';
  ctx.font = '900 22px Orbitron, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VOGE 525AC', 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRoadsterWheel(
  radius: number,
  width: number,
  rimMat: THREE.Material,
  tireMat: THREE.Material,
  discMat: THREE.Material,
  isFront: boolean
): THREE.Group {
  const g = new THREE.Group();

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius - width * 0.34, width * 0.42, 22, 48),
    tireMat
  );
  tire.rotation.y = Math.PI / 2;
  g.add(tire);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.65, 32, 1, true),
    rimMat
  );
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  // Multi-spoke dark alloy wheel
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.2, radius * 0.63, 0.018), rimMat);
    spoke.position.set(0, Math.cos(a) * radius * 0.31, Math.sin(a) * radius * 0.31);
    spoke.rotation.x = a;
    g.add(spoke);
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, width * 0.85, 16), rimMat);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  const discR = isFront ? radius * 0.56 : radius * 0.42;
  const disc = new THREE.Mesh(new THREE.RingGeometry(discR * 0.54, discR, 36), discMat);
  disc.rotation.y = Math.PI / 2;
  disc.position.x = width * 0.36;
  g.add(disc);

  if (isFront) {
    const disc2 = disc.clone();
    disc2.position.x = -width * 0.36;
    g.add(disc2);
  }

  return g;
}

/**
 * Builds the user's exact Voge 525 AC from the reference photo (forward: +Z, up: +Y).
 */
export function buildVoge525AC(): THREE.Group {
  const root = new THREE.Group();

  const tankTex = createVogeSilverTankTexture();

  const tankMat = new THREE.MeshPhysicalMaterial({
    map: tankTex,
    roughness: 0.28,
    metalness: 0.68,
    clearcoat: 0.45,
  });

  const satinSilverMat = new THREE.MeshStandardMaterial({
    color: 0xa6aeb8,
    metalness: 0.82,
    roughness: 0.28,
  });

  const matteGreyMat = new THREE.MeshStandardMaterial({
    color: 0x454b54,
    metalness: 0.45,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.5,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d22, // Black sculpted two-piece seat from photo
    roughness: 0.82,
    metalness: 0.06,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17191e,
    roughness: 0.8,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x13161c,
    metalness: 0.65,
    roughness: 0.28,
  });

  const discMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });

  // 1. Wheels
  const frontWheel = buildRoadsterWheel(0.30, 0.125, rimMat, tireMat, discMat, true);
  frontWheel.position.set(0, 0.30, 0.72);
  const rearWheel = buildRoadsterWheel(0.31, 0.165, rimMat, tireMat, discMat, false);
  rearWheel.position.set(0, 0.31, -0.70);
  root.add(frontWheel, rearWheel);

  // 2. Silver Inverted KYB Front Forks + Matte Grey Front Fender
  for (const side of [-1, 1]) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 14), satinSilverMat);
    upper.position.set(side * 0.10, 0.74, 0.53);
    upper.rotation.x = -0.40;

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.36, 14), blackMat);
    lower.position.set(side * 0.10, 0.44, 0.66);
    lower.rotation.x = -0.40;
    root.add(upper, lower);
  }

  const fender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.13, 24, 1, true, -Math.PI * 0.28, Math.PI * 0.52),
    matteGreyMat
  );
  fender.rotation.z = Math.PI / 2;
  fender.position.set(0, 0.30, 0.72);
  root.add(fender);

  // 3. Round LED Halo Headlight + TFT Dash
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.085, 0.09, 24), blackMat);
  housing.rotation.x = Math.PI / 2;
  housing.position.set(0, 0.86, 0.60);
  root.add(housing);

  const drlRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.009, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  drlRing.position.set(0, 0.86, 0.648);
  root.add(drlRing);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.02), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
  dash.position.set(0, 0.99, 0.52);
  dash.rotation.x = -0.55;
  root.add(dash);

  // 4. Wide Handlebars + Raised Stalk Mirrors (matching photo)
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.74, 12), blackMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.99, 0.42);
  root.add(bar);

  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), blackMat);
    stalk.position.set(side * 0.24, 1.07, 0.42);
    stalk.rotation.z = side * -0.25;

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.018), blackMat);
    mirrorHead.position.set(side * 0.28, 1.15, 0.42);
    root.add(stalk, mirrorHead);
  }

  // 5. Sculpted Silver-Grey Fuel Tank
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 18), tankMat);
  tank.scale.set(0.88, 0.78, 1.55);
  tank.position.set(0, 0.88, 0.14);
  root.add(tank);

  // Silver side boomerang panels under the seat (signature 525 AC!)
  for (const side of [-1, 1]) {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.34), satinSilverMat);
    sidePanel.position.set(side * 0.155, 0.69, -0.18);
    sidePanel.rotation.x = 0.24;
    root.add(sidePanel);
  }

  // 6. Black Two-Piece Stepped Seat + Taillight
  const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.34), seatMat);
  riderSeat.position.set(0, 0.76, -0.18);
  riderSeat.rotation.x = 0.06;

  const pillionSeat = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.28), seatMat);
  pillionSeat.position.set(0, 0.81, -0.46);
  pillionSeat.rotation.x = -0.06;
  root.add(riderSeat, pillionSeat);

  const tailLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.025, 0.03),
    new THREE.MeshBasicMaterial({ color: 0xff1e38 })
  );
  tailLight.position.set(0, 0.81, -0.62);
  root.add(tailLight);

  // Red & Black Full-Face Helmet resting on the passenger seat (personal touch from photo!)
  const helmetGroup = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), blackMat);
  shell.scale.set(0.92, 0.95, 1.12);
  const redStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.05, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 })
  );
  redStripe.position.set(0, 0.09, 0);
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.075, 18, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.6 })
  );
  visor.position.set(0, 0.01, 0.02);
  helmetGroup.add(shell, redStripe, visor);
  helmetGroup.position.set(0, 0.96, -0.46);
  helmetGroup.rotation.y = 0.35;
  root.add(helmetGroup);

  // 7. Black Engine Block + Circular Silver Clutch Ring + Silver Skid Plate
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.30, 0.40), blackMat);
  engine.position.set(0, 0.49, 0.05);
  root.add(engine);

  for (const side of [-1, 1]) {
    const clutchRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 24), satinSilverMat);
    clutchRing.rotation.y = Math.PI / 2;
    clutchRing.position.set(side * 0.156, 0.43, 0.02);
    root.add(clutchRing);
  }

  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.24), satinSilverMat);
  skidPlate.position.set(0, 0.33, 0.22);
  skidPlate.rotation.x = -0.45;
  root.add(skidPlate);

  // Swingarm + Silver Kickstand
  for (const side of [-1, 1]) {
    const swing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.58), blackMat);
    swing.position.set(side * 0.125, 0.34, -0.42);
    swing.rotation.x = 0.06;
    root.add(swing);
  }

  const kickstand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 8), satinSilverMat);
  kickstand.position.set(-0.16, 0.16, -0.05);
  kickstand.rotation.z = 0.32;
  root.add(kickstand);

  // 8. Upswept Brushed Stainless Exhaust (Right Side) + Rear Tire Hugger
  const exPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.46, 16), satinSilverMat);
  exPipe.rotation.x = -Math.PI / 2 + 0.34;
  exPipe.position.set(0.17, 0.50, -0.45);
  root.add(exPipe);

  const hugger = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.18, 20, 1, true, Math.PI * 0.52, Math.PI * 0.38),
    blackMat
  );
  hugger.rotation.z = Math.PI / 2;
  hugger.position.set(0, 0.31, -0.70);
  root.add(hugger);

  return root;
}
