import * as THREE from 'three';

/**
 * Builds a 3D tuxedo cat ("Oreo") loafing on a cozy garage cushion.
 * Modeled after Oreo's black-and-white mask, white nose blaze, pink nose,
 * tucked white front paws, green eyes, and long black tail.
 */
export function buildOreoCat(): THREE.Group {
  const root = new THREE.Group();

  // Materials
  const blackFur = new THREE.MeshStandardMaterial({
    color: 0x15161a,
    roughness: 0.88,
    metalness: 0.02,
  });
  const whiteFur = new THREE.MeshStandardMaterial({
    color: 0xf4f3ef,
    roughness: 0.85,
    metalness: 0.02,
  });
  const pinkNoseMat = new THREE.MeshStandardMaterial({
    color: 0xf0a6ae,
    roughness: 0.55,
    metalness: 0.04,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a30,
    roughness: 0.75,
  });
  const eyeIrisMat = new THREE.MeshStandardMaterial({
    color: 0x3b8c7e,
    roughness: 0.18,
    metalness: 0.1,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xfafaf8 });

  // Cozy round garage cat bed / cushion
  const bedBaseMat = new THREE.MeshStandardMaterial({
    color: 0x222834,
    roughness: 0.92,
  });
  const bedCushionMat = new THREE.MeshStandardMaterial({
    color: 0xd9d3c7,
    roughness: 0.95,
  });

  const bedRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.075, 14, 28),
    bedBaseMat
  );
  bedRim.rotation.x = Math.PI / 2;
  bedRim.position.y = 0.065;
  bedRim.castShadow = true;
  bedRim.receiveShadow = true;
  root.add(bedRim);

  const bedPillow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.37, 0.08, 28),
    bedCushionMat
  );
  bedPillow.position.y = 0.045;
  bedPillow.receiveShadow = true;
  root.add(bedPillow);

  // Cat group sitting on the cushion
  const cat = new THREE.Group();
  cat.position.set(0, 0.08, 0.01);
  root.add(cat);

  // Chonky loaf body (black back & flanks)
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 18), blackFur);
  body.scale.set(1.06, 0.78, 1.42);
  body.position.set(0, 0.145, -0.04);
  body.castShadow = true;
  body.receiveShadow = true;
  cat.add(body);

  // Extra chonk haunches
  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 16), blackFur);
  haunch.scale.set(1.12, 0.76, 1.05);
  haunch.position.set(0, 0.13, -0.14);
  haunch.castShadow = true;
  cat.add(haunch);

  // Fluffy white chest / bib
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), whiteFur);
  chest.scale.set(0.96, 0.88, 0.92);
  chest.position.set(0, 0.135, 0.165);
  chest.castShadow = true;
  cat.add(chest);

  // White underside belly peek
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 12), whiteFur);
  belly.scale.set(0.95, 0.45, 1.35);
  belly.position.set(0, 0.075, -0.02);
  cat.add(belly);

  // Tucked front paws (like Oreo's loaf pose)
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), whiteFur);
    leg.scale.set(0.92, 0.72, 1.35);
    leg.position.set(side * 0.105, 0.055, 0.235);
    leg.rotation.y = side * -0.14;
    leg.castShadow = true;
    cat.add(leg);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), whiteFur);
    paw.scale.set(1.0, 0.62, 1.18);
    paw.position.set(side * 0.095, 0.04, 0.285);
    paw.castShadow = true;
    cat.add(paw);
  }

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.275, 0.215);
  headGroup.rotation.x = 0.06;
  headGroup.rotation.y = -0.08;
  cat.add(headGroup);

  // Black cranium / mask
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.13, 22, 18), blackFur);
  cranium.scale.set(1.06, 0.95, 1.02);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // White cheeks / muzzle / chin
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.086, 18, 14), whiteFur);
  muzzle.scale.set(1.12, 0.74, 0.92);
  muzzle.position.set(0, -0.046, 0.062);
  headGroup.add(muzzle);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), whiteFur);
  chin.scale.set(1.0, 0.65, 0.9);
  chin.position.set(0, -0.082, 0.055);
  headGroup.add(chin);

  // White nose blaze (triangular stripe up between the eyes)
  const blaze = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.095, 12), whiteFur);
  blaze.scale.set(0.95, 1.0, 0.55);
  blaze.position.set(0, 0.018, 0.112);
  blaze.rotation.x = -0.25;
  headGroup.add(blaze);

  // Cute pink nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), pinkNoseMat);
  nose.scale.set(1.15, 0.8, 0.85);
  nose.position.set(0, -0.018, 0.132);
  headGroup.add(nose);

  // Eyes (green-teal iris + vertical pupil + catchlight)
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.052, 0.014, 0.108);
    eyeGroup.rotation.y = side * 0.28;

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), eyeIrisMat);
    iris.scale.set(1.05, 0.95, 0.55);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), pupilMat);
    pupil.scale.set(0.55, 1.25, 0.55);
    pupil.position.z = 0.008;
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), catchlightMat);
    glint.position.set(0.005, 0.006, 0.013);
    eyeGroup.add(glint);

    headGroup.add(eyeGroup);
  }

  // Pointed tuxedo ears
  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.082, 0.105, -0.01);
    earGroup.rotation.z = side * -0.34;
    earGroup.rotation.x = 0.16;
    earGroup.rotation.y = side * 0.18;

    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.105, 12), blackFur);
    outerEar.scale.set(1.0, 1.0, 0.65);
    outerEar.castShadow = true;
    earGroup.add(outerEar);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.075, 10), innerEarMat);
    innerEar.scale.set(1.0, 1.0, 0.45);
    innerEar.position.set(0, -0.006, 0.012);
    earGroup.add(innerEar);

    headGroup.add(earGroup);
  }

  // White cheek whiskers & brow whiskers
  const whiskerGeo = new THREE.CylinderGeometry(0.0014, 0.0008, 0.11, 6);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(side * 0.095, -0.036 + i * 0.009, 0.09);
      w.rotation.z = Math.PI / 2 + side * (-0.18 + i * 0.14);
      w.rotation.y = side * -0.25;
      headGroup.add(w);
    }
    const brow = new THREE.Mesh(whiskerGeo, whiskerMat);
    brow.scale.set(1, 0.65, 1);
    brow.position.set(side * 0.06, 0.068, 0.082);
    brow.rotation.z = side * 0.35;
    brow.rotation.x = 0.4;
    headGroup.add(brow);
  }

  // Long black tail curving around the side of the cushion (like photo 2)
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.10, -0.27),
    new THREE.Vector3(0.11, 0.07, -0.32),
    new THREE.Vector3(0.24, 0.055, -0.22),
    new THREE.Vector3(0.28, 0.055, -0.02),
    new THREE.Vector3(0.23, 0.055, 0.16),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 22, 0.032, 10, false);
  const tail = new THREE.Mesh(tailGeo, blackFur);
  tail.castShadow = true;
  cat.add(tail);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 10), blackFur);
  tailTip.position.set(0.23, 0.055, 0.16);
  cat.add(tailTip);

  return root;
}
