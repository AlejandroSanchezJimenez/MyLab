import * as THREE from 'three';
import { MOTOGP_RIDERS, RiderLivery } from '../data/riders';

export interface YamahaM1Parts {
  root: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  brakeDiscs: THREE.Mesh[];
}

interface LoftStation {
  z: number;
  yTop: number;
  yBot: number;
  halfW: number;
  power?: number;
}

/**
 * Generates a watertight, smooth, UV-mapped 3D mesh by interpolating cross-sectional stations along Z.
 * Builds Right (+X) and Left (-X) halves with independent seam vertices so UVs never stretch or mirror.
 */
function createLoftedGeometry(
  rawStations: LoftStation[],
  zSteps = 36,
  halfSegments = 16
): THREE.BufferGeometry {
  const ptsTop = rawStations.map((s) => new THREE.Vector3(s.halfW, s.yTop, s.z));
  const ptsBot = rawStations.map((s) => new THREE.Vector3(s.power ?? 1.15, s.yBot, s.z));

  const curveTop = new THREE.CatmullRomCurve3(ptsTop);
  const curveBot = new THREE.CatmullRomCurve3(ptsBot);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const buildHalf = (isRight: boolean) => {
    const baseOffset = positions.length / 3;
    const startAngle = isRight ? -Math.PI * 0.5 : Math.PI * 0.5;
    const endAngle = isRight ? Math.PI * 0.5 : Math.PI * 1.5;

    for (let i = 0; i <= zSteps; i++) {
      const t = i / zSteps;
      const topP = curveTop.getPoint(t);
      const botP = curveBot.getPoint(t);

      const z = topP.z;
      const halfW = Math.max(0.002, topP.x);
      const yTop = topP.y;
      const yBot = botP.y;
      const yMid = (yTop + yBot) * 0.5;
      const halfH = Math.max(0.002, (yTop - yBot) * 0.5);
      const pwr = THREE.MathUtils.clamp(botP.x, 0.7, 2.2);

      for (let j = 0; j <= halfSegments; j++) {
        const frac = j / halfSegments;
        const theta = startAngle + frac * (endAngle - startAngle);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const x = Math.sign(cosT) * Math.pow(Math.abs(cosT), 1 / pwr) * halfW;
        const y = yMid + Math.sign(sinT) * Math.pow(Math.abs(sinT), 1 / pwr) * halfH;

        positions.push(x, y, z);

        const u = isRight ? t : 1.0 - t;
        const v = (sinT + 1.0) * 0.5;
        uvs.push(u, v);
      }
    }

    const stride = halfSegments + 1;
    for (let i = 0; i < zSteps; i++) {
      for (let j = 0; j < halfSegments; j++) {
        const a = baseOffset + i * stride + j;
        const b = baseOffset + (i + 1) * stride + j;
        const c = baseOffset + (i + 1) * stride + (j + 1);
        const d = baseOffset + i * stride + (j + 1);

        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    // Half end caps (rear & front)
    const rearFirst = rawStations[0];
    const rearCenterIdx = positions.length / 3;
    positions.push(0, (rearFirst.yTop + rearFirst.yBot) * 0.5, rearFirst.z);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < halfSegments; j++) {
      indices.push(rearCenterIdx, baseOffset + j + 1, baseOffset + j);
    }

    const frontLast = rawStations[rawStations.length - 1];
    const frontCenterIdx = positions.length / 3;
    positions.push(0, (frontLast.yTop + frontLast.yBot) * 0.5, frontLast.z);
    uvs.push(0.5, 0.5);
    const frontBase = baseOffset + zSteps * stride;
    for (let j = 0; j < halfSegments; j++) {
      indices.push(frontCenterIdx, frontBase + j, frontBase + j + 1);
    }
  };

  buildHalf(true);
  buildHalf(false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-res procedural livery texture for any MotoGP rider livery.
 */
function createFairingLiveryTexture(livery: RiderLivery): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  if (livery.isRepsol) {
    // Crisp White mid-fairing base
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 1024, 1024);

    // Repsol Orange upper fairing & nose
    ctx.fillStyle = '#ff7300';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1024, 0);
    ctx.lineTo(1024, 240);
    ctx.lineTo(540, 220);
    ctx.lineTo(0, 290);
    ctx.closePath();
    ctx.fill();

    // Iconic Vibrant Red lower-mid sweep
    ctx.fillStyle = '#e61919';
    ctx.beginPath();
    ctx.moveTo(220, 770);
    ctx.lineTo(780, 440);
    ctx.lineTo(1024, 490);
    ctx.lineTo(1024, 790);
    ctx.closePath();
    ctx.fill();

    // Dark Navy Belly Pan + Orange tip
    ctx.fillStyle = '#0c1844';
    ctx.fillRect(0, 780, 1024, 244);
    ctx.fillStyle = '#ff7300';
    ctx.fillRect(720, 820, 304, 204);

    // Diagonal bold black REPSOL across white fairing
    ctx.save();
    ctx.translate(490, 485);
    ctx.rotate(-0.36);
    ctx.fillStyle = '#111827';
    ctx.font = '900 94px Orbitron, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REPSOL', 0, 0);
    ctx.restore();

    // HRC & HONDA & Red Bull / One HEART.
    ctx.fillStyle = '#0c1844';
    ctx.font = '900 32px Orbitron, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HRC', 845, 310);

    ctx.fillStyle = '#111827';
    ctx.font = '900 28px Orbitron, Arial Black, sans-serif';
    ctx.fillText('HONDA', 460, 748);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px Orbitron, Arial Black, sans-serif';
    ctx.fillText('One HEART.', 460, 845);
    ctx.fillStyle = '#ff1e38';
    ctx.font = '900 44px Orbitron, Arial Black, sans-serif';
    ctx.fillText('Red Bull', 460, 910);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  ctx.fillStyle = livery.baseColor;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle horizontal tech lines
  ctx.strokeStyle = livery.accentColor + '33';
  ctx.lineWidth = 3;
  for (let y = 260; y < 740; y += 28) {
    ctx.beginPath();
    ctx.moveTo(180, y);
    ctx.lineTo(840, y - 28);
    ctx.stroke();
  }

  // Primary Upper Fairing
  ctx.fillStyle = livery.primaryColor;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(1024, 0);
  ctx.lineTo(1024, 225);
  ctx.lineTo(620, 215);
  ctx.lineTo(280, 300);
  ctx.lineTo(0, 255);
  ctx.closePath();
  ctx.fill();

  // Secondary Belly Pan
  ctx.fillStyle = livery.secondaryColor;
  ctx.beginPath();
  ctx.moveTo(0, 820);
  ctx.lineTo(160, 770);
  ctx.lineTo(940, 815);
  ctx.lineTo(1024, 840);
  ctx.lineTo(1024, 1024);
  ctx.lineTo(0, 1024);
  ctx.closePath();
  ctx.fill();

  // Monster Claws (Yamaha) or Racing Diagonal Slash (Ducati/Honda/Aprilia)
  if (livery.hasMonsterClaws) {
    ctx.save();
    ctx.translate(520, 465);
    ctx.fillStyle = livery.accentColor;
    const drawClaw = (ox: number, h: number, tilt: number) => {
      ctx.save();
      ctx.translate(ox, 0);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.moveTo(-20, -h * 0.52);
      ctx.lineTo(18, -h * 0.48);
      ctx.quadraticCurveTo(8, 0, 12, h * 0.5);
      ctx.lineTo(-10, h * 0.52);
      ctx.quadraticCurveTo(-8, 0, -14, -h * 0.36);
      ctx.lineTo(-30, -h * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawClaw(-64, 240, -0.05);
    drawClaw(0, 265, 0.0);
    drawClaw(64, 235, 0.05);
    ctx.restore();
  } else {
    ctx.fillStyle = livery.accentColor;
    ctx.beginPath();
    ctx.moveTo(260, 560);
    ctx.lineTo(740, 330);
    ctx.lineTo(780, 395);
    ctx.lineTo(300, 625);
    ctx.closePath();
    ctx.fill();
  }

  // Main Sponsor text
  ctx.fillStyle = livery.baseColor === '#f8fafc' ? '#0f1c4d' : '#ffffff';
  ctx.font = '900 44px Orbitron, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(livery.sponsorMain, 520, 665);
  ctx.fillStyle = livery.accentColor;
  ctx.font = '800 22px Orbitron, Arial, sans-serif';
  ctx.fillText(`#${livery.number}  ${livery.brandText}`, 520, 698);

  // Belly pan sponsor
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px Orbitron, Arial Black, sans-serif';
  ctx.fillText(livery.sponsorSub, 480, 885);

  // Upper fairing brand
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px Orbitron, Arial Black, sans-serif';
  ctx.fillText(livery.brandText, 220, 145);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createNumberPlateTexture(livery: RiderLivery): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (livery.isRepsol) {
    // Red nose number field with White top REPSOL banner & Orange sides
    ctx.fillStyle = '#e61919';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 138);
    ctx.fillStyle = '#ff7300';
    ctx.fillRect(0, 0, 62, 512);
    ctx.fillRect(450, 0, 62, 512);

    ctx.fillStyle = '#111827';
    ctx.font = '900 40px Orbitron, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REPSOL', 256, 98);
  } else {
    ctx.fillStyle = livery.baseColor === '#f8fafc' ? '#101828' : livery.baseColor;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = livery.primaryColor;
    ctx.fillRect(0, 0, 76, 512);
    ctx.fillRect(436, 0, 76, 512);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px Orbitron, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(livery.sponsorSub, 256, 118);
  }

  ctx.save();
  ctx.translate(256, 265);
  ctx.transform(1, 0, -0.15, 1, 0, 0);
  ctx.font = '900 205px Orbitron, Arial Black, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 18;
  ctx.strokeStyle = livery.numberStroke;
  ctx.strokeText(livery.number, 0, 0);
  ctx.fillStyle = livery.numberColor;
  ctx.fillText(livery.number, 0, 0);
  ctx.restore();

  ctx.fillStyle = livery.accentColor;
  ctx.font = '800 26px Orbitron, Arial, sans-serif';
  ctx.fillText(livery.sponsorMain, 256, 405);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Tail cowl livery texture with rider number & brand on both sides.
 */
function createTailLiveryTexture(livery: RiderLivery): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = livery.baseColor === '#f8fafc' ? '#0f1c4d' : livery.baseColor;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(140, 512);
  ctx.lineTo(310, 260);
  ctx.lineTo(360, 260);
  ctx.lineTo(220, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = livery.primaryColor;
  ctx.beginPath();
  ctx.moveTo(220, 512);
  ctx.lineTo(360, 260);
  ctx.lineTo(410, 260);
  ctx.lineTo(290, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px Orbitron, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(livery.sponsorMain, 210, 175);
  ctx.fillStyle = livery.accentColor;
  ctx.font = '900 26px Orbitron, Arial, sans-serif';
  ctx.fillText(`#${livery.number}`, 210, 210);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCarbonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#232834' : '#0b0d12';
      ctx.fillRect(x, y, 7, 7);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function buildWheel(
  radius: number,
  width: number,
  rimMat: THREE.Material,
  tireMat: THREE.Material,
  discMat: THREE.Material,
  caliperMat: THREE.Material,
  isFront: boolean
): { wheelGroup: THREE.Group; disc: THREE.Mesh } {
  const wheelGroup = new THREE.Group();

  const tireGeo = new THREE.TorusGeometry(radius - width * 0.34, width * 0.43, 28, 64);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.rotation.y = Math.PI / 2;
  wheelGroup.add(tire);

  const barrelGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.68, 40, 1, true);
  const barrel = new THREE.Mesh(barrelGeo, rimMat);
  barrel.rotation.z = Math.PI / 2;
  wheelGroup.add(barrel);

  const stripeMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
  for (const side of [-1, 1]) {
    const stripeGeo = new THREE.TorusGeometry(radius * 0.66, 0.004, 8, 56);
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.rotation.y = Math.PI / 2;
    stripe.position.x = side * (width * 0.32);
    wheelGroup.add(stripe);
  }

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spokeGeo = new THREE.BoxGeometry(width * 0.22, radius * 0.63, 0.022);
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.set(0, Math.cos(a) * radius * 0.31, Math.sin(a) * radius * 0.31);
    spoke.rotation.x = a;
    wheelGroup.add(spoke);
  }

  const hubGeo = new THREE.CylinderGeometry(0.052, 0.052, width * 0.86, 20);
  const hub = new THREE.Mesh(hubGeo, rimMat);
  hub.rotation.z = Math.PI / 2;
  wheelGroup.add(hub);

  const discR = isFront ? radius * 0.56 : radius * 0.42;
  const discGeo = new THREE.RingGeometry(discR * 0.54, discR, 44);
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.y = Math.PI / 2;
  disc.position.x = isFront ? width * 0.36 : -width * 0.36;
  wheelGroup.add(disc);

  if (isFront) {
    const disc2 = disc.clone();
    disc2.position.x = -width * 0.36;
    wheelGroup.add(disc2);

    for (const side of [-1, 1]) {
      const calGeo = new THREE.BoxGeometry(0.048, 0.095, 0.055);
      const cal = new THREE.Mesh(calGeo, caliperMat);
      cal.position.set(side * width * 0.38, -discR * 0.48, -discR * 0.58);
      wheelGroup.add(cal);
    }
  }

  return { wheelGroup, disc };
}

/**
 * Builds a MotoGP prototype bike with the specified rider's livery & race number.
 * Forward: +Z, Up: +Y.
 */
export function buildYamahaM1(livery: RiderLivery = MOTOGP_RIDERS[0]): YamahaM1Parts {
  const root = new THREE.Group();

  const liveryTex = createFairingLiveryTexture(livery);
  const tailTex = createTailLiveryTexture(livery);
  const number20Tex = createNumberPlateTexture(livery);
  const carbonTex = createCarbonTexture();

  // Satin-gloss racing finish without blinding bloom hotspots
  const fairingMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: 0.38,
    metalness: 0.18,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  });

  const yamahaBlueMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(livery.primaryColor),
    metalness: 0.3,
    roughness: 0.34,
    clearcoat: 0.38,
    clearcoatRoughness: 0.22,
  });

  const monsterBlackMat = new THREE.MeshPhysicalMaterial({
    map: tailTex,
    color: 0xffffff,
    metalness: 0.25,
    roughness: 0.38,
    clearcoat: 0.25,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex,
    color: 0xffffff,
    metalness: 0.32,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });

  const ohlinsGoldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.88,
    roughness: 0.24,
  });

  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.82,
    roughness: 0.32,
  });

  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(livery.frameColor ?? '#1b1f27'),
    metalness: 0.78,
    roughness: 0.30,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17191e,
    roughness: 0.8,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(livery.rimColor ?? '#12161e'),
    metalness: 0.55,
    roughness: 0.28,
  });

  const discMat = new THREE.MeshStandardMaterial({
    color: 0x646b75,
    metalness: 0.78,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });

  const numberPlateMat = new THREE.MeshPhysicalMaterial({
    map: number20Tex,
    roughness: 0.32,
    clearcoat: 0.35,
    side: THREE.DoubleSide,
  });

  const windscreenMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.34,
    roughness: 0.1,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  // 1. WHEELS
  const front = buildWheel(0.315, 0.135, rimMat, tireMat, discMat, aluminumMat, true);
  front.wheelGroup.position.set(0, -0.285, 0.72);

  const rear = buildWheel(0.33, 0.195, rimMat, tireMat, discMat, aluminumMat, false);
  rear.wheelGroup.position.set(0, -0.27, -0.72);

  root.add(front.wheelGroup, rear.wheelGroup);

  // 2. INVERTED ÖHLINS FORKS (exact line from triple clamp (0, 0.35, 0.50) to axle (0, -0.285, 0.72))
  for (const side of [-1, 1]) {
    const upperGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.38, 16);
    const upper = new THREE.Mesh(upperGeo, ohlinsGoldMat);
    upper.position.set(side * 0.10, 0.16, 0.565);
    upper.rotation.x = -0.34;

    const lowerGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.34, 16);
    const lower = new THREE.Mesh(lowerGeo, aluminumMat);
    lower.position.set(side * 0.10, -0.14, 0.67);
    lower.rotation.x = -0.34;

    const ductGeo = new THREE.BoxGeometry(0.032, 0.11, 0.13);
    const duct = new THREE.Mesh(ductGeo, carbonMat);
    duct.position.set(side * 0.10, -0.265, 0.66);
    root.add(upper, lower, duct);
  }

  const fenderGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.14, 28, 1, true, -Math.PI * 0.32, Math.PI * 0.58);
  const fender = new THREE.Mesh(fenderGeo, carbonMat);
  fender.rotation.z = Math.PI / 2;
  fender.position.set(0, -0.285, 0.72);
  root.add(fender);

  // 3. SCULPTED WATER-TIGHT MAIN FAIRING + BELLY PAN
  const mainBodyGeo = createLoftedGeometry(
    [
      { z: -0.14, yTop: 0.20, yBot: -0.28, halfW: 0.15, power: 1.4 },
      { z: 0.08, yTop: 0.24, yBot: -0.32, halfW: 0.21, power: 1.5 },
      { z: 0.32, yTop: 0.30, yBot: -0.30, halfW: 0.23, power: 1.45 },
      { z: 0.54, yTop: 0.37, yBot: -0.22, halfW: 0.20, power: 1.3 },
      { z: 0.72, yTop: 0.35, yBot: 0.08, halfW: 0.145, power: 1.15 },
      { z: 0.85, yTop: 0.26, yBot: 0.15, halfW: 0.075, power: 1.0 },
    ],
    36,
    32
  );
  const mainBody = new THREE.Mesh(mainBodyGeo, fairingMat);
  root.add(mainBody);

  // Recessed Radiator Grille
  const radGeo = new THREE.BoxGeometry(0.24, 0.24, 0.06);
  const radMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.45 });
  const radiator = new THREE.Mesh(radGeo, radMat);
  radiator.position.set(0, -0.02, 0.45);
  radiator.rotation.x = 0.25;
  root.add(radiator);

  // Front #20 Nose Faceplate
  const nosePlateGeo = new THREE.CylinderGeometry(0.105, 0.155, 0.23, 24, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
  const nosePlate = new THREE.Mesh(nosePlateGeo, numberPlateMat);
  nosePlate.position.set(0, 0.285, 0.725);
  nosePlate.rotation.x = -0.68;
  root.add(nosePlate);

  // Central M1 Ram-Air Intake
  const intakeGeo = new THREE.BoxGeometry(0.10, 0.044, 0.05);
  const intake = new THREE.Mesh(intakeGeo, new THREE.MeshBasicMaterial({ color: 0x030407 }));
  intake.position.set(0, 0.195, 0.845);
  root.add(intake);

  // Sweeping Curved Gullwing Aero Mustache Wing
  const wingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.01, -0.08),
    new THREE.Vector3(-0.17, -0.02, 0.03),
    new THREE.Vector3(0.0, 0.02, 0.08),
    new THREE.Vector3(0.17, -0.02, 0.03),
    new THREE.Vector3(0.26, 0.01, -0.08),
  ]);
  const wingGeo = new THREE.TubeGeometry(wingCurve, 32, 0.015, 8, false);
  wingGeo.scale(1, 0.42, 1.6);
  const frontWing = new THREE.Mesh(wingGeo, yamahaBlueMat);
  frontWing.position.set(0, 0.145, 0.735);
  root.add(frontWing);

  // Sleek Bubble Windscreen tucked behind #20 nose
  const screenGeo = new THREE.CylinderGeometry(0.125, 0.155, 0.24, 24, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
  const windscreen = new THREE.Mesh(screenGeo, windscreenMat);
  windscreen.position.set(0, 0.415, 0.59);
  windscreen.rotation.x = -0.82;
  root.add(windscreen);

  // 4. SCULPTED LOFTED FUEL TANK (Yamaha Blue)
  const tankGeo = createLoftedGeometry(
    [
      { z: -0.22, yTop: 0.31, yBot: 0.16, halfW: 0.14, power: 1.4 },
      { z: -0.04, yTop: 0.41, yBot: 0.18, halfW: 0.185, power: 1.5 },
      { z: 0.16, yTop: 0.45, yBot: 0.22, halfW: 0.175, power: 1.5 },
      { z: 0.34, yTop: 0.40, yBot: 0.24, halfW: 0.135, power: 1.3 },
    ],
    22,
    24
  );
  const tank = new THREE.Mesh(tankGeo, yamahaBlueMat);
  root.add(tank);

  // 5. RISING TAIL COWL + RIDER SEAT + BACKSTOP PAD (connected smoothly to tank)
  const tailGeo = createLoftedGeometry(
    [
      { z: -0.94, yTop: 0.48, yBot: 0.40, halfW: 0.075, power: 1.2 },
      { z: -0.74, yTop: 0.46, yBot: 0.31, halfW: 0.13, power: 1.4 },
      { z: -0.50, yTop: 0.39, yBot: 0.22, halfW: 0.15, power: 1.4 },
      { z: -0.20, yTop: 0.28, yBot: 0.16, halfW: 0.14, power: 1.3 },
    ],
    24,
    24
  );
  const tail = new THREE.Mesh(tailGeo, monsterBlackMat);
  root.add(tail);

  const seatGeo = new THREE.BoxGeometry(0.21, 0.05, 0.32);
  const seat = new THREE.Mesh(seatGeo, tireMat);
  seat.position.set(0, 0.275, -0.31);
  seat.rotation.x = 0.18;
  root.add(seat);

  const backstopGeo = new THREE.BoxGeometry(0.17, 0.09, 0.08);
  const backstop = new THREE.Mesh(backstopGeo, tireMat);
  backstop.position.set(0, 0.38, -0.49);
  backstop.rotation.x = -0.38;
  root.add(backstop);

  // 6. DELTABOX FRAME + CARBON SWINGARM + HUGGER + SHORT AKRAPOVIČ EXHAUST
  for (const side of [-1, 1]) {
    const sparCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.15, 0.31, 0.32),
      new THREE.Vector3(side * 0.165, 0.16, 0.02),
      new THREE.Vector3(side * 0.15, -0.10, -0.14),
    ]);
    const sparGeo = new THREE.TubeGeometry(sparCurve, 16, 0.030, 8, false);
    const spar = new THREE.Mesh(sparGeo, darkFrameMat);
    root.add(spar);

    const swingGeo = new THREE.BoxGeometry(0.042, 0.09, 0.62);
    const swing = new THREE.Mesh(swingGeo, darkFrameMat);
    swing.position.set(side * 0.135, -0.23, -0.42);
    swing.rotation.x = 0.08;
    root.add(swing);
  }

  const huggerGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.19, 24, 1, true, Math.PI * 0.08, Math.PI * 0.44);
  const hugger = new THREE.Mesh(huggerGeo, carbonMat);
  hugger.rotation.z = Math.PI / 2;
  hugger.position.set(0, -0.27, -0.72);
  root.add(hugger);

  // Short Stubby Akrapovič Exhaust angled UP and BACK (-Z, +Y)
  const exGeo = new THREE.CylinderGeometry(0.038, 0.050, 0.28, 18);
  const exhaust = new THREE.Mesh(exGeo, carbonMat);
  exhaust.rotation.x = -Math.PI / 2 + 0.34;
  exhaust.rotation.z = 0.08;
  exhaust.position.set(0.17, -0.15, -0.45);
  root.add(exhaust);

  const exTipGeo = new THREE.CylinderGeometry(0.039, 0.039, 0.035, 18);
  const exTip = new THREE.Mesh(exTipGeo, aluminumMat);
  exTip.rotation.x = -Math.PI / 2 + 0.34;
  exTip.position.set(0.175, -0.10, -0.58);
  root.add(exTip);

  for (const side of [-1, 1]) {
    const barGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 12);
    const bar = new THREE.Mesh(barGeo, darkFrameMat);
    bar.position.set(side * 0.19, 0.37, 0.37);
    bar.rotation.z = side * 1.32;
    bar.rotation.y = side * 0.25;
    root.add(bar);
  }

  return {
    root,
    frontWheel: front.wheelGroup,
    rearWheel: rear.wheelGroup,
    brakeDiscs: [front.disc, rear.disc],
  };
}
