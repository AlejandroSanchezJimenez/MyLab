import * as THREE from 'three';

function createBrittanyCoatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm white / cream base
  ctx.fillStyle = '#ece6dc';
  ctx.fillRect(0, 0, 256, 256);

  // Fine liver-brown roan ticking / speckles
  for (let i = 0; i < 1800; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(x) * 256;
    const py = Math.abs(y) * 256;
    const r = 1 + (i % 3) * 0.9;
    ctx.fillStyle = i % 4 === 0 ? '#7b492c' : '#9c6848';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Large signature chocolate-brown Brittany patches
  ctx.fillStyle = '#6d3e24';
  for (const [cx, cy, rx, ry] of [
    [72, 110, 38, 28],
    [186, 140, 34, 24],
    [130, 52, 26, 20],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Kiara — Brittany Spaniel (Bretón): speckled liver-brown & white coat,
 * floppy brown ears, white blaze, lying alert on a garage mat.
 */
export function buildKiaraDog(): THREE.Group {
  const root = new THREE.Group();

  const roanMat = new THREE.MeshStandardMaterial({
    map: createBrittanyCoatTexture(),
    roughness: 0.88,
    metalness: 0.02,
  });
  const brownFur = new THREE.MeshStandardMaterial({
    color: 0x6b3b22,
    roughness: 0.86,
    metalness: 0.02,
  });
  const whiteFur = new THREE.MeshStandardMaterial({
    color: 0xf1ece3,
    roughness: 0.88,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x4b2b1e,
    roughness: 0.45,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2a180d, roughness: 0.2 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x3b6e8c, roughness: 0.6 });

  // Garage wooden-plank / turf mat
  const matBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.035, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x2e4a36, roughness: 0.95 })
  );
  matBase.position.y = 0.0175;
  matBase.receiveShadow = true;
  root.add(matBase);

  const plank = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.025, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 })
  );
  plank.position.y = 0.04;
  plank.receiveShadow = true;
  root.add(plank);

  const dog = new THREE.Group();
  dog.position.set(0, 0.055, 0);
  root.add(dog);

  // Body (lying down, ready to spring)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.19, 22, 16), roanMat);
  torso.scale.set(0.95, 0.82, 1.72);
  torso.position.set(0, 0.145, -0.04);
  torso.castShadow = true;
  dog.add(torso);

  // Brown saddle patch on flank
  const patch = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), brownFur);
  patch.scale.set(0.35, 0.85, 1.15);
  patch.position.set(0.145, 0.16, -0.02);
  dog.add(patch);

  // Collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.02, 10, 20), collarMat);
  collar.rotation.x = Math.PI / 2.4;
  collar.position.set(0, 0.21, 0.21);
  dog.add(collar);

  // Front legs stretched forward
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.30, 12), roanMat);
    leg.rotation.x = Math.PI / 2;
    leg.rotation.z = side * 0.1;
    leg.position.set(side * 0.105, 0.042, 0.31);
    leg.castShadow = true;
    dog.add(leg);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), roanMat);
    paw.scale.set(1.0, 0.6, 1.25);
    paw.position.set(side * 0.115, 0.03, 0.45);
    dog.add(paw);
  }

  // Tucked hind legs
  for (const side of [-1, 1]) {
    const hind = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), roanMat);
    hind.scale.set(0.75, 0.72, 1.25);
    hind.position.set(side * 0.14, 0.09, -0.22);
    hind.castShadow = true;
    dog.add(hind);
  }

  // Short Brittany bobtail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), brownFur);
  tail.scale.set(0.9, 0.9, 1.3);
  tail.position.set(0, 0.18, -0.36);
  dog.add(tail);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.23, 0.31);
  head.rotation.x = 0.08;
  dog.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), brownFur);
  skull.scale.set(0.95, 0.92, 1.05);
  skull.castShadow = true;
  head.add(skull);

  // White speckled blaze on forehead
  const blaze = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 10), roanMat);
  blaze.scale.set(0.85, 1, 0.45);
  blaze.position.set(0, 0.035, 0.095);
  blaze.rotation.x = -0.35;
  head.add(blaze);

  // Snout
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), roanMat);
  snout.scale.set(0.85, 0.72, 1.25);
  snout.position.set(0, -0.025, 0.105);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), noseMat);
  nose.scale.set(1.15, 0.85, 0.9);
  nose.position.set(0, -0.012, 0.182);
  head.add(nose);

  // Eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), eyeMat);
    eye.position.set(side * 0.046, 0.022, 0.095);
    head.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), glintMat);
    glint.position.set(side * 0.046 + 0.004, 0.027, 0.109);
    head.add(glint);
  }

  // Floppy feathered Brittany ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), brownFur);
    ear.scale.set(0.45, 1.35, 0.85);
    ear.position.set(side * 0.108, -0.015, 0.0);
    ear.rotation.z = side * 0.25;
    ear.rotation.x = 0.15;
    ear.castShadow = true;
    head.add(ear);
  }

  // White chest ruff
  const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), whiteFur);
  ruff.scale.set(0.95, 0.85, 0.8);
  ruff.position.set(0, 0.12, 0.20);
  dog.add(ruff);

  return root;
}

/**
 * Noah — Golden Retriever: warm golden coat, cream chest feathering,
 * standing happily seeking attention.
 */
export function buildNoahDog(): THREE.Group {
  const root = new THREE.Group();

  const goldenFur = new THREE.MeshStandardMaterial({
    color: 0xd8ad64,
    roughness: 0.86,
    metalness: 0.02,
  });
  const creamFur = new THREE.MeshStandardMaterial({
    color: 0xeed9ad,
    roughness: 0.88,
  });
  const blackNose = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.35,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x20150d, roughness: 0.18 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xef8597, roughness: 0.55 });

  // Standing body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.21, 22, 16), goldenFur);
  torso.scale.set(0.92, 0.96, 1.75);
  torso.position.set(0, 0.44, 0);
  torso.castShadow = true;
  root.add(torso);

  // Fluffy cream chest
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 14), creamFur);
  chest.scale.set(0.95, 1.05, 0.95);
  chest.position.set(0, 0.43, 0.24);
  chest.castShadow = true;
  root.add(chest);

  // 4 standing legs
  const legPositions: [number, number][] = [
    [-0.105, 0.23],
    [0.105, 0.23],
    [-0.11, -0.24],
    [0.11, -0.24],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.38, 12), creamFur);
    leg.position.set(lx, 0.19, lz);
    leg.castShadow = true;
    root.add(leg);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), creamFur);
    paw.scale.set(1.0, 0.6, 1.25);
    paw.position.set(lx, 0.026, lz + 0.025);
    root.add(paw);
  }

  // Feathered golden tail held happily up
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.48, -0.34),
    new THREE.Vector3(0.03, 0.54, -0.48),
    new THREE.Vector3(0.05, 0.62, -0.58),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.036, 10, false), goldenFur);
  tail.castShadow = true;
  root.add(tail);

  // Neck & friendly head tilted slightly seeking attention
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.14, 0.22, 16), goldenFur);
  neck.position.set(0, 0.58, 0.27);
  neck.rotation.x = 0.35;
  neck.castShadow = true;
  root.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.69, 0.35);
  head.rotation.z = 0.08;
  root.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.132, 22, 16), goldenFur);
  skull.scale.set(1.02, 0.96, 1.04);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.074, 16, 12), creamFur);
  snout.scale.set(0.88, 0.72, 1.25);
  snout.position.set(0, -0.028, 0.115);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), blackNose);
  nose.scale.set(1.15, 0.85, 0.85);
  nose.position.set(0, -0.012, 0.198);
  head.add(nose);

  // Happy tongue peek
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), tongueMat);
  tongue.scale.set(0.85, 0.4, 1.25);
  tongue.position.set(0, -0.068, 0.155);
  tongue.rotation.x = 0.4;
  head.add(tongue);

  // Gentle dark eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), eyeMat);
    eye.position.set(side * 0.052, 0.024, 0.108);
    head.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), glintMat);
    glint.position.set(side * 0.052 + 0.005, 0.029, 0.123);
    head.add(glint);
  }

  // Floppy golden ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), goldenFur);
    ear.scale.set(0.45, 1.25, 0.88);
    ear.position.set(side * 0.122, -0.015, -0.01);
    ear.rotation.z = side * 0.22;
    ear.castShadow = true;
    head.add(ear);
  }

  return root;
}

/**
 * Minnie — Seal-point Siamese cat: creamy fawn body, dark chocolate face mask,
 * ears & paws, icy blue eyes, and pink tongue sticking out (blep), baker by trade.
 */
export function buildMinnieCat(): THREE.Group {
  const root = new THREE.Group();

  const creamCoat = new THREE.MeshStandardMaterial({
    color: 0xdccbb0,
    roughness: 0.86,
    metalness: 0.02,
  });
  const sealPoint = new THREE.MeshStandardMaterial({
    color: 0x2b1e19,
    roughness: 0.84,
    metalness: 0.02,
  });
  const blueEyeMat = new THREE.MeshStandardMaterial({
    color: 0x5ba3d0,
    roughness: 0.16,
    metalness: 0.1,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x06080d });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0xf48b9c,
    roughness: 0.45,
  });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xfbfaf6 });

  // Soft baker's cushion
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.075, 24),
    new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.95 })
  );
  cushion.position.y = 0.0375;
  cushion.receiveShadow = true;
  root.add(cushion);

  const cat = new THREE.Group();
  cat.position.set(0, 0.07, 0);
  root.add(cat);

  // Cream Siamese loaf body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.185, 22, 16), creamCoat);
  body.scale.set(0.95, 0.78, 1.38);
  body.position.set(0, 0.125, -0.04);
  body.castShadow = true;
  cat.add(body);

  // Fluffy cream chest
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), creamCoat);
  chest.scale.set(0.95, 0.85, 0.9);
  chest.position.set(0, 0.12, 0.135);
  cat.add(chest);

  // Seal-brown front paws tucked in (ready to knead bread)
  for (const side of [-1, 1]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), sealPoint);
    paw.scale.set(0.95, 0.62, 1.3);
    paw.position.set(side * 0.08, 0.04, 0.215);
    paw.rotation.y = side * -0.32;
    paw.castShadow = true;
    cat.add(paw);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.175);
  head.rotation.x = 0.08;
  cat.add(head);

  // Cream back of head + dark seal-point face mask
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 16), creamCoat);
  cranium.scale.set(1.02, 0.95, 1.0);
  cranium.castShadow = true;
  head.add(cranium);

  const faceMask = new THREE.Mesh(new THREE.SphereGeometry(0.106, 20, 16), sealPoint);
  faceMask.scale.set(0.92, 0.85, 0.78);
  faceMask.position.set(0, -0.008, 0.042);
  head.add(faceMask);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), sealPoint);
  muzzle.scale.set(1.08, 0.75, 0.85);
  muzzle.position.set(0, -0.042, 0.086);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), sealPoint);
  nose.position.set(0, -0.02, 0.128);
  head.add(nose);

  // Signature pink tongue sticking out (blep!)
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), tongueMat);
  tongue.scale.set(0.92, 0.38, 1.35);
  tongue.position.set(0, -0.062, 0.128);
  tongue.rotation.x = 0.32;
  head.add(tongue);

  // Icy blue Siamese eyes
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.046, 0.008, 0.104);
    eyeGroup.rotation.y = side * 0.25;

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.020, 12, 10), blueEyeMat);
    iris.scale.set(1.05, 0.88, 0.55);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.010, 10, 10), pupilMat);
    pupil.scale.set(0.55, 1.15, 0.55);
    pupil.position.z = 0.007;
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), glintMat);
    glint.position.set(0.004, 0.005, 0.012);
    eyeGroup.add(glint);

    head.add(eyeGroup);
  }

  // Seal-brown pointed ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.10, 12), sealPoint);
    ear.scale.set(1.0, 1.0, 0.62);
    ear.position.set(side * 0.075, 0.098, -0.01);
    ear.rotation.z = side * -0.32;
    ear.rotation.x = 0.16;
    ear.castShadow = true;
    head.add(ear);
  }

  // White whiskers
  const whiskerGeo = new THREE.CylinderGeometry(0.0012, 0.0007, 0.095, 6);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(side * 0.085, -0.034 + i * 0.008, 0.086);
      w.rotation.z = Math.PI / 2 + side * (-0.18 + i * 0.14);
      w.rotation.y = side * -0.25;
      head.add(w);
    }
  }

  // Seal-brown tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.09, -0.24),
    new THREE.Vector3(-0.12, 0.06, -0.28),
    new THREE.Vector3(-0.23, 0.05, -0.15),
    new THREE.Vector3(-0.25, 0.05, 0.02),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.028, 10, false), sealPoint);
  tail.castShadow = true;
  cat.add(tail);

  return root;
}
