import * as THREE from 'three';

function createKLECowlTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Dark slate metallic green-grey base matching the KLE 500
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#364544');
  grad.addColorStop(0.55, '#2b3837');
  grad.addColorStop(1, '#1f2929');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle red/white diagonal stripe + bold KLE graphic
  ctx.save();
  ctx.translate(256, 118);
  ctx.rotate(-0.18);
  ctx.font = 'italic 900 78px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#f2f2f2';
  ctx.strokeText('KLE', 0, 0);
  ctx.fillStyle = '#cf1f28';
  ctx.fillText('KLE', 0, 0);
  ctx.restore();

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'italic 700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Limited Edition', 250, 178);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('Kawasaki', 325, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSpokedTrailWheel(
  radius: number,
  width: number,
  rimMat: THREE.Material,
  tireMat: THREE.Material,
  discMat: THREE.Material,
  blackMat: THREE.Material,
  isFront: boolean
): THREE.Group {
  const g = new THREE.Group();

  // Dual-sport tire
  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius - width * 0.36, width * 0.44, 18, 44),
    tireMat
  );
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  // Silver alloy rim barrel
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, width * 0.62, 28, 1, true),
    rimMat
  );
  rim.rotation.z = Math.PI / 2;
  g.add(rim);

  // Center hub
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, width * 0.9, 16),
    rimMat
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  // Wire spokes (16 crossed spokes)
  const spokeGeo = new THREE.CylinderGeometry(0.0032, 0.0032, radius * 0.70, 5);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    const side = i % 2 === 0 ? 1 : -1;
    spoke.position.set(side * 0.014, Math.cos(a) * radius * 0.36, Math.sin(a) * radius * 0.36);
    spoke.rotation.x = a;
    spoke.rotation.z = side * 0.08;
    g.add(spoke);
  }

  // Brake disc
  const disc = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.24, radius * (isFront ? 0.50 : 0.40), 24),
    discMat
  );
  disc.rotation.y = Math.PI / 2;
  disc.position.x = isFront ? 0.055 : -0.055;
  g.add(disc);

  // Signature black front brake disc guard from photo
  if (isFront) {
    const guard = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.024, 18, 1, false, -0.4, Math.PI * 1.15),
      blackMat
    );
    guard.rotation.z = Math.PI / 2;
    guard.position.x = 0.068;
    g.add(guard);
  }

  return g;
}

/**
 * Builds the Kawasaki KLE 500 (Limited Edition) dual-sport motorcycle
 * without any rider, matching the dark slate green-grey fairings,
 * red frame & fork gaiters, tall smoked windscreen, and trail stance.
 */
export function buildKawasakiKLE500(): THREE.Group {
  const root = new THREE.Group();

  const cowlTex = createKLECowlTexture();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c3837,
    roughness: 0.32,
    metalness: 0.45,
    clearcoat: 0.5,
  });
  const cowlDecalMat = new THREE.MeshPhysicalMaterial({
    map: cowlTex,
    roughness: 0.3,
    metalness: 0.4,
    clearcoat: 0.55,
  });
  const redFrameMat = new THREE.MeshStandardMaterial({
    color: 0xc41e24,
    roughness: 0.35,
    metalness: 0.35,
  });
  const redGaiterMat = new THREE.MeshStandardMaterial({
    color: 0xd12229,
    roughness: 0.62,
    metalness: 0.05,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.55,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const screenMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1216,
    roughness: 0.12,
    metalness: 0.2,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x22252b,
    roughness: 0.84,
    metalness: 0.04,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xbac2cc,
    metalness: 0.85,
    roughness: 0.24,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x191b20,
    roughness: 0.85,
    metalness: 0.05,
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.82,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: 0xffd27d,
    emissiveIntensity: 0.65,
    roughness: 0.15,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });

  // Wheels (21" front, 17" rear)
  const frontR = 0.355;
  const rearR = 0.315;
  const frontWheel = buildSpokedTrailWheel(frontR, 0.095, silverMat, tireMat, discMat, blackMat, true);
  frontWheel.position.set(0, frontR, 0.74);
  root.add(frontWheel);

  const rearWheel = buildSpokedTrailWheel(rearR, 0.125, silverMat, tireMat, discMat, blackMat, false);
  rearWheel.position.set(0, rearR, -0.70);
  root.add(rearWheel);

  // Red tubular cradle frame
  for (const side of [-1, 1]) {
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 10), redFrameMat);
    spar.rotation.x = Math.PI / 2 - 0.18;
    spar.position.set(side * 0.125, 0.60, 0.02);
    root.add(spar);

    const downtube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.56, 10), redFrameMat);
    downtube.rotation.x = -0.45;
    downtube.position.set(side * 0.095, 0.47, 0.34);
    root.add(downtube);

    const subframe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), redFrameMat);
    subframe.rotation.x = Math.PI / 2 + 0.18;
    subframe.position.set(side * 0.11, 0.70, -0.48);
    root.add(subframe);
  }

  // Swingarm
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.64), silverMat);
    arm.position.set(side * 0.115, 0.34, -0.39);
    arm.rotation.x = 0.08;
    root.add(arm);
  }

  // Parallel-twin 498cc engine & black bash plate
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.34), silverMat);
  engineBlock.position.set(0, 0.42, 0.08);
  engineBlock.castShadow = true;
  root.add(engineBlock);

  const clutchCover = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.33, 18), silverMat);
  clutchCover.rotation.z = Math.PI / 2;
  clutchCover.position.set(0, 0.34, 0.04);
  root.add(clutchCover);

  const bashPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.44), blackMat);
  bashPlate.position.set(0, 0.24, 0.12);
  bashPlate.rotation.x = -0.18;
  root.add(bashPlate);

  // Radiator
  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.05), blackMat);
  radiator.position.set(0, 0.62, 0.36);
  radiator.rotation.x = 0.25;
  root.add(radiator);

  // Upswept right-side exhaust
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.85, 10), blackMat);
  pipe.rotation.x = Math.PI / 2 + 0.16;
  pipe.position.set(0.145, 0.34, -0.18);
  root.add(pipe);

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.48, 14), blackMat);
  muffler.rotation.x = Math.PI / 2 + 0.28;
  muffler.position.set(0.165, 0.56, -0.58);
  muffler.castShadow = true;
  root.add(muffler);

  // Front forks + signature red accordion gaiters
  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, 0.66, 0.52);
  forkGroup.rotation.x = -0.42;
  root.add(forkGroup);

  for (const side of [-1, 1]) {
    const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.58, 12), silverMat);
    upperLeg.position.set(side * 0.105, 0.12, 0);
    forkGroup.add(upperLeg);

    const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.40, 12), silverMat);
    lowerLeg.position.set(side * 0.105, -0.26, 0);
    forkGroup.add(lowerLeg);

    // Ribbed red fork gaiter
    for (let r = 0; r < 9; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0085, 8, 14), redGaiterMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(side * 0.105, -0.09 + r * 0.022, 0);
      forkGroup.add(rib);
    }
  }

  // High trail front fender
  const frontFender = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.03, 0.52),
    bodyMat
  );
  frontFender.position.set(0, 0.69, 0.72);
  frontFender.rotation.x = 0.18;
  frontFender.castShadow = true;
  root.add(frontFender);

  // Rally nose fairing + rectangular headlight + tall smoked windscreen
  const noseFairing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.34), bodyMat);
  noseFairing.position.set(0, 0.96, 0.44);
  noseFairing.rotation.x = -0.25;
  noseFairing.castShadow = true;
  root.add(noseFairing);

  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.05), headlightMat);
  headlight.position.set(0, 0.93, 0.60);
  headlight.rotation.x = -0.22;
  root.add(headlight);

  // Amber turn signals
  for (const side of [-1, 1]) {
    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.036, 0.045), amberMat);
    blinker.position.set(side * 0.195, 0.93, 0.53);
    root.add(blinker);
  }

  // Tall smoked windscreen
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.32, 0.018), screenMat);
  windscreen.position.set(0, 1.18, 0.47);
  windscreen.rotation.x = -0.44;
  root.add(windscreen);

  // Wide trail handlebars + handguards + mirrors
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.76, 10), blackMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.07, 0.35);
  root.add(bar);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 10), blackMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.34, 1.07, 0.35);
    root.add(grip);

    // Handguard
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.055), screenMat);
    guard.position.set(side * 0.33, 1.07, 0.40);
    guard.rotation.y = side * -0.18;
    root.add(guard);

    // Mirror stalk + mirror head
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), blackMat);
    stalk.position.set(side * 0.24, 1.16, 0.35);
    stalk.rotation.z = side * -0.25;
    root.add(stalk);

    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), blackMat);
    mirror.scale.set(1.3, 0.85, 0.38);
    mirror.position.set(side * 0.27, 1.24, 0.35);
    root.add(mirror);
  }

  // Fuel tank & KLE side cowls with graphic decal
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.48), bodyMat);
  tank.position.set(0, 0.86, 0.14);
  tank.rotation.x = 0.08;
  tank.castShadow = true;
  root.add(tank);

  for (const side of [-1, 1]) {
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.25, 0.44), cowlDecalMat);
    cowl.position.set(side * 0.17, 0.82, 0.20);
    cowl.rotation.y = side * 0.14;
    cowl.castShadow = true;
    root.add(cowl);
  }

  // Stepped dual-sport seat + rear luggage rack
  const frontSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.38), seatMat);
  frontSeat.position.set(0, 0.77, -0.20);
  frontSeat.rotation.x = 0.05;
  frontSeat.castShadow = true;
  root.add(frontSeat);

  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.28), seatMat);
  rearSeat.position.set(0, 0.82, -0.48);
  rearSeat.rotation.x = -0.06;
  root.add(rearSeat);

  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.46), bodyMat);
  tailCowl.position.set(0, 0.74, -0.56);
  tailCowl.rotation.x = -0.14;
  root.add(tailCowl);

  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.24), blackMat);
  rack.position.set(0, 0.86, -0.74);
  root.add(rack);

  // Side kickstand
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.38, 8), blackMat);
  stand.position.set(-0.18, 0.16, -0.08);
  stand.rotation.z = 0.42;
  root.add(stand);

  return root;
}
