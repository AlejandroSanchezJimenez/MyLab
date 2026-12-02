import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AppMode, EngineContext } from '../core/types';
import { buildTunerCar, TUNER_CARS } from '../models/TunerCar';
import { buildYamahaM1 } from '../models/YamahaM1';
import { buildVoge525AC } from '../models/Voge525AC';
import { buildKawasakiKLE500 } from '../models/KawasakiKLE500';
import { buildOreoCat } from '../models/OreoCat';
import { buildKiaraDog, buildNoahDog, buildMinnieCat } from '../models/Pets';
import { MOTOGP_RIDERS } from '../data/riders';

interface VehicleBlueprint {
  id: string;
  name: string;
  subtitle: string;
  kind: 'CAR' | 'MOTO' | 'CAT' | 'DOG';
  yOffset: number; // height offset above platform surface
  inspectDist: number;
  stats: {
    power: string;
    torque: string;
    zeroToHundred: string;
    engine: string;
    topSpeed: string;
  };
  create: () => {
    root: THREE.Group;
    underglow?: { mesh: THREE.Mesh; light: THREE.PointLight };
  };
}

interface GarageStand {
  id: string;
  label: string;
  pos: [number, number, number]; // surface center where vehicle sits
  rotY: number;
  elevated: boolean;
  vehicleId: string;
}

interface ActiveStandVehicle {
  stand: GarageStand;
  blueprint: VehicleBlueprint;
  group: THREE.Group;
  focusPos: THREE.Vector3;
  underglow?: { mesh: THREE.Mesh; light: THREE.PointLight };
}

function buildVehicleCatalog(): VehicleBlueprint[] {
  const list: VehicleBlueprint[] = [];

  for (const carSpec of TUNER_CARS) {
    list.push({
      id: carSpec.id,
      name: carSpec.name,
      subtitle: carSpec.subtitle,
      kind: 'CAR',
      yOffset: 0,
      inspectDist: 4.5,
      stats: carSpec.stats,
      create: () => {
        const c = buildTunerCar(carSpec);
        return { root: c.root, underglow: { mesh: c.underglowMesh, light: c.underglowLight } };
      },
    });
  }

  list.push({
    id: 'voge-525ac',
    name: 'VOGE 525 AC',
    subtitle: 'PERSONAL GARAGE // NEO-RETRO ROADSTER',
    kind: 'MOTO',
    yOffset: 0,
    inspectDist: 2.35,
    stats: {
      power: '47.6 HP @ 8,500 RPM',
      torque: '44.5 NM @ 7,000 RPM',
      zeroToHundred: '4.9 SEC',
      engine: '494cc PARALLEL-TWIN DOHC',
      topSpeed: '175 KM/H',
    },
    create: () => ({ root: buildVoge525AC() }),
  });

  list.push({
    id: 'kawasaki-kle-500',
    name: 'KAWASAKI KLE 500',
    subtitle: 'LIMITED EDITION // DUAL-SPORT TRAIL',
    kind: 'MOTO',
    yOffset: 0,
    inspectDist: 2.45,
    stats: {
      power: '48 HP @ 8,500 RPM',
      torque: '41 NM @ 6,500 RPM',
      zeroToHundred: '5.1 SEC',
      engine: '498cc PARALLEL-TWIN DOHC',
      topSpeed: '170 KM/H',
    },
    create: () => ({ root: buildKawasakiKLE500() }),
  });

  const motoIds = [
    { id: 'quartararo-20', power: '290+ HP @ 16,500 RPM', torque: '125 NM', z100: '2.5 SEC', eng: '1000cc INLINE-4 CROSSPLANE', top: '358 KM/H' },
    { id: 'marquez-honda-93', power: '295+ HP @ 16,500 RPM', torque: '128 NM', z100: '2.5 SEC', eng: '1000cc V4 FACTORY HRC', top: '360 KM/H' },
    { id: 'bagnaia-63', power: '300+ HP @ 16,800 RPM', torque: '130 NM', z100: '2.4 SEC', eng: '1000cc DESMODROMIC V4', top: '364 KM/H' },
  ];

  for (const m of motoIds) {
    const rider = MOTOGP_RIDERS.find((r) => r.id === m.id)!;
    list.push({
      id: `moto-${rider.id}`,
      name: `${rider.bikeName} #${rider.number}`,
      subtitle: `${rider.name} // ${rider.team}`,
      kind: 'MOTO',
      yOffset: 0.60,
      inspectDist: 2.5,
      stats: {
        power: m.power,
        torque: m.torque,
        zeroToHundred: m.z100,
        engine: m.eng,
        topSpeed: m.top,
      },
      create: () => ({ root: buildYamahaM1(rider).root }),
    });
  }

  list.push({
    id: 'oreo-cat',
    name: 'OREO',
    subtitle: 'GARAGE MASCOT // TUXEDO CAT',
    kind: 'CAT',
    yOffset: 0,
    inspectDist: 1.45,
    stats: {
      power: '95 DB PURR',
      torque: '7.4 KG CHONK',
      zeroToHundred: '3 AM ZOOMIES',
      engine: 'Gato gordo',
      topSpeed: '32 KM/H',
    },
    create: () => ({ root: buildOreoCat() }),
  });

  list.push({
    id: 'kiara-dog',
    name: 'KIARA',
    subtitle: 'GARAGE CREW // BRETÓN',
    kind: 'DOG',
    yOffset: 0,
    inspectDist: 1.75,
    stats: {
      power: 'BRETÓN',
      torque: '9999 RPM',
      zeroToHundred: 'TURBO NON-STOP',
      engine: 'Hiperactiva y esquizofrénica',
      topSpeed: '45 KM/H',
    },
    create: () => ({ root: buildKiaraDog() }),
  });

  list.push({
    id: 'noah-dog',
    name: 'NOAH',
    subtitle: 'GARAGE CREW // GOLDEN RETRIEVER',
    kind: 'DOG',
    yOffset: 0,
    inspectDist: 1.85,
    stats: {
      power: 'GOLDEN RETRIEVER',
      torque: 'MIMO MÁXIMO',
      zeroToHundred: 'BUSCA ATENCIÓN',
      engine: 'Pasiva y mimosa, siempre busca atención',
      topSpeed: 'PASEO TRANQUILO',
    },
    create: () => ({ root: buildNoahDog() }),
  });

  list.push({
    id: 'minnie-cat',
    name: 'MINNIE',
    subtitle: 'GARAGE CREW // SIAMESA',
    kind: 'CAT',
    yOffset: 0,
    inspectDist: 1.45,
    stats: {
      power: 'SIAMESA',
      torque: 'LENGUA FUERA',
      zeroToHundred: 'AMASADO 120 BPM',
      engine: 'Panadera de profesión',
      topSpeed: 'HORNO 24/7',
    },
    create: () => ({ root: buildMinnieCat() }),
  });

  return list;
}

function createBannerTexture(title: string, bg: string, fg: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = fg;
  ctx.font = '900 74px Orbitron, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 98);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDynoScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 160);
  const bars = [40, 68, 92, 118, 134, 142, 128, 105, 84];
  bars.forEach((h, i) => {
    ctx.fillStyle = i > 5 ? '#ff2e63' : '#00eaff';
    ctx.fillRect(22 + i * 24, 145 - h, 16, h);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('DYNOJET // HP/RPM', 14, 20);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GarageMode implements AppMode {
  public readonly id = 'garage' as const;
  public readonly label = 'GARAGE // UNDERGROUND';

  private group = new THREE.Group();
  private envRT: THREE.WebGLRenderTarget | null = null;
  private catalog: VehicleBlueprint[] = buildVehicleCatalog();
  private stands: GarageStand[] = [
    { id: 'front-left', label: 'STAND 01 · FRONT LEFT', pos: [-4.4, 0, 3.8], rotY: 0.55, elevated: false, vehicleId: 'charger-toretto' },
    { id: 'front-right', label: 'STAND 02 · FRONT RIGHT', pos: [4.4, 0, 3.8], rotY: -0.55, elevated: false, vehicleId: 'rx7-veilside' },
    { id: 'center-lift', label: 'STAND 03 · CENTER DYNO LIFT', pos: [0, 1.15, -6.2], rotY: Math.PI / 2, elevated: true, vehicleId: 'skyline-r34' },
    { id: 'side-l1', label: 'STAND 04 · LEFT FRONT LIFT', pos: [-11.8, 0.85, 1.0], rotY: 1.05, elevated: true, vehicleId: 'voge-525ac' },
    { id: 'side-l2', label: 'STAND 05 · LEFT REAR LIFT', pos: [-11.8, 0.85, -6.6], rotY: 0.78, elevated: true, vehicleId: 'moto-quartararo-20' },
    { id: 'side-r1', label: 'STAND 06 · RIGHT FRONT LIFT', pos: [11.8, 0.85, 1.0], rotY: -1.05, elevated: true, vehicleId: 'moto-marquez-honda-93' },
    { id: 'side-r2', label: 'STAND 07 · RIGHT REAR LIFT', pos: [11.8, 0.85, -6.6], rotY: -0.78, elevated: true, vehicleId: 'moto-bagnaia-63' },
    { id: 'oreo-lounge', label: 'CORNER 08 · OREO LOUNGE', pos: [2.3, 0, 6.4], rotY: -0.45, elevated: false, vehicleId: 'oreo-cat' },
    { id: 'kiara-corner', label: 'CORNER 09 · KIARA MAT', pos: [-2.3, 0, 6.4], rotY: 0.45, elevated: false, vehicleId: 'kiara-dog' },
    { id: 'noah-corner', label: 'CORNER 10 · NOAH SPOT', pos: [-3.4, 0, -0.3], rotY: 0.65, elevated: false, vehicleId: 'noah-dog' },
    { id: 'minnie-corner', label: 'CORNER 11 · MINNIE BAKERY', pos: [3.4, 0, -0.3], rotY: -0.65, elevated: false, vehicleId: 'minnie-cat' },
  ];
  private activeVehicles: ActiveStandVehicle[] = [];
  private colliders: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  private selectedStandId = 'side-l1';
  private raycaster = new THREE.Raycaster();

  // Walk / Free-Roam state
  private walkPos = new THREE.Vector3(0, 1.65, 9.2);
  private walkYaw = 0;
  private walkPitch = -0.05;
  private keys = new Set<string>();
  private dragging = false;
  private dragDist = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Inspect state
  private inspected: ActiveStandVehicle | null = null;
  private nearestVehicle: ActiveStandVehicle | null = null;
  private wasFpsLockedBeforeInspect = false;
  private inspectYaw = 0.65;
  private inspectPitch = 0.22;
  private underglowOn = true;

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'KeyE' && !this.inspected && this.nearestVehicle) {
      this.enterInspect(this.nearestVehicle);
    }
    if (e.code === 'Escape' && this.inspected) {
      this.exitInspect();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, select, .garage-panel, .garage-dock, .garage-stand-bar, .hud-topbar')) return;
    this.dragging = true;
    this.dragDist = 0;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (document.pointerLockElement === this.ctxRef.renderer.domElement && !this.inspected) {
      this.walkYaw -= e.movementX * 0.0022;
      this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - e.movementY * 0.0022, -0.65, 0.55);
      return;
    }

    if (!this.dragging) return;
    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;
    this.dragDist += Math.hypot(dx, dy);
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    if (this.inspected) {
      this.inspectYaw += dx * 0.006;
      this.inspectPitch = THREE.MathUtils.clamp(this.inspectPitch + dy * 0.004, 0.06, 0.75);
    } else {
      this.walkYaw += dx * 0.004;
      this.walkPitch = THREE.MathUtils.clamp(this.walkPitch + dy * 0.003, -0.45, 0.45);
    }
  };

  private onPointerUp = () => {
    this.dragging = false;
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.ctxRef.renderer.domElement;
    const cursorEl = document.getElementById('custom-cursor');
    const crosshairEl = document.getElementById('fps-crosshair');
    if (cursorEl) cursorEl.style.display = locked ? 'none' : '';
    if (crosshairEl) crosshairEl.classList.toggle('hidden', !locked);
  };

  private onBlur = () => {
    this.keys.clear();
    this.dragging = false;
  };

  private ctxRef!: EngineContext;

  private onCanvasClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, select, .garage-panel, .garage-dock, .garage-stand-bar, .hud-topbar')) return;
    if (this.inspected || this.dragDist > 8) return;

    const canvas = this.ctxRef.renderer.domElement;
    const isLocked = document.pointerLockElement === canvas;

    const ndc = isLocked
      ? new THREE.Vector2(0, 0)
      : new THREE.Vector2(
          (e.clientX / window.innerWidth) * 2 - 1,
          -(e.clientY / window.innerHeight) * 2 + 1
        );
    this.raycaster.setFromCamera(ndc, this.ctxRef.camera);

    for (const v of this.activeVehicles) {
      const hits = this.raycaster.intersectObject(v.group, true);
      if (hits.length > 0) {
        this.ctxRef.audio.playClick();
        this.enterInspect(v);
        return;
      }
    }

    if (!isLocked) {
      canvas.requestPointerLock?.();
    }
  };

  public init(ctx: EngineContext): void {
    this.ctxRef = ctx;
    this.activeVehicles = [];
    this.colliders = [];
    this.inspected = null;
    this.nearestVehicle = null;
    this.walkPos.set(0, 1.65, 9.2);
    this.walkYaw = 0;
    this.walkPitch = -0.05;
    this.underglowOn = true;

    ctx.scene.background = new THREE.Color(0x090807);
    ctx.scene.fog = new THREE.FogExp2(0x090807, 0.018);

    const pmrem = new THREE.PMREMGenerator(ctx.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    ctx.scene.environment = this.envRT.texture;
    ctx.scene.environmentIntensity = 0.45;
    roomEnv.dispose();
    pmrem.dispose();

    ctx.camera.fov = 58;
    ctx.camera.updateProjectionMatrix();

    ctx.setPostFX({
      chromaticAberration: 0.0012,
      vignette: 0.42,
      filmGrain: 0.022,
      glitchIntensity: 0,
      scanlineIntensity: 0,
      amberTint: 0.08,
      bloomStrength: 0.20,
    });

    ctx.audio.setGarageMusic(true);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    ctx.renderer.domElement.addEventListener('click', this.onCanvasClick);

    this.buildWarehouseEnvironment();
    this.populateAllStands();

    ctx.scene.add(this.group);
    this.renderHud();
  }

  private addCollider(cx: number, cz: number, halfW: number, halfD: number): void {
    const pad = 0.55; // player capsule radius
    this.colliders.push({
      minX: cx - halfW - pad,
      maxX: cx + halfW + pad,
      minZ: cz - halfD - pad,
      maxZ: cz + halfD + pad,
    });
  }

  private buildWarehouseEnvironment(): void {
    // Fast, balanced warehouse lighting (Hemisphere + 1 Directional replaces 4 heavy SpotLights)
    const hemi = new THREE.HemisphereLight(0xffe8c8, 0x221d18, 0.95);
    const keyDir = new THREE.DirectionalLight(0xffeed6, 1.35);
    keyDir.position.set(4, 10, 6);
    this.group.add(hemi, keyDir);

    // Concrete / Epoxy Garage Floor (38x30)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(38, 30),
      new THREE.MeshStandardMaterial({ color: 0x221d18, roughness: 0.48, metalness: 0.18 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);

    // Warehouse Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b231b, roughness: 0.82, metalness: 0.2 });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(38, 9.5), wallMat);
    backWall.position.set(0, 4.75, -12.5);
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 9.5), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-16.5, 4.75, 0);
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 9.5), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(16.5, 4.75, 0);
    this.group.add(backWall, leftWall, rightWall);

    // Instanced Steel Trusses, Wall Pillars & Hanging Shop Lamps (3 draw calls total)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.5, metalness: 0.72 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    const dummy = new THREE.Object3D();

    const trussInst = new THREE.InstancedMesh(new THREE.BoxGeometry(33, 0.28, 0.35), steelMat, 4);
    const lampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.08, 0.28), lampMat, 12);
    const pillarInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 9.5, 0.35), steelMat, 8);

    const tzList = [-10, -4, 2, 8];
    let lampIdx = 0;
    let pillarIdx = 0;
    tzList.forEach((tz, i) => {
      dummy.position.set(0, 9.1, tz);
      dummy.updateMatrix();
      trussInst.setMatrixAt(i, dummy.matrix);

      for (const lx of [-10, 0, 10]) {
        dummy.position.set(lx, 8.9, tz);
        dummy.updateMatrix();
        lampInst.setMatrixAt(lampIdx++, dummy.matrix);
      }
      for (const px of [-16.3, 16.3]) {
        dummy.position.set(px, 4.75, tz);
        dummy.updateMatrix();
        pillarInst.setMatrixAt(pillarIdx++, dummy.matrix);
      }
    });
    this.group.add(trussInst, lampInst, pillarInst);

    // Yellow Workshop Safety Bay Lines on Floor
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xd97706 });
    const bayStripes: [number, number, number, number][] = [
      [0, -9.2, 7.6, 0.08],
      [0, -3.2, 7.6, 0.08],
      [-4.4, 6.4, 3.6, 0.07],
      [4.4, 6.4, 3.6, 0.07],
    ];
    for (const [bx, bz, bw, bd] of bayStripes) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), hazardMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(bx, 0.01, bz);
      this.group.add(line);
    }

    // 10 Sponsor Banners around Back & Side Walls
    const banners: { title: string; bg: string; fg: string; accent: string; pos: [number, number, number]; rotY?: number }[] = [
      { title: 'SPARCO', bg: '#0b2d6b', fg: '#ffffff', accent: '#38bdf8', pos: [-0.5, 6.4, -12.4] },
      { title: 'HKS', bg: '#111827', fg: '#eab308', accent: '#a855f7', pos: [4.6, 6.4, -12.4] },
      { title: 'TOYO', bg: '#0f2e6e', fg: '#ffffff', accent: '#60a5fa', pos: [4.6, 4.7, -12.4] },
      { title: 'KONI', bg: '#b91c1c', fg: '#fef08a', accent: '#ffffff', pos: [-5.6, 5.4, -12.4] },
      { title: 'H&R', bg: '#e2e8f0', fg: '#1e293b', accent: '#ef4444', pos: [9.8, 6.4, -12.4] },
      { title: 'AKRAPOVIC', bg: '#18181b', fg: '#ef4444', accent: '#f59e0b', pos: [-10.6, 6.4, -12.4] },
      { title: 'NOS', bg: '#0c1c3d', fg: '#00eaff', accent: '#ff2e63', pos: [-16.4, 5.6, -3.2], rotY: Math.PI / 2 },
      { title: 'MICHELIN', bg: '#1e3a8a', fg: '#facc15', accent: '#ffffff', pos: [-16.4, 5.6, 3.2], rotY: Math.PI / 2 },
      { title: 'BREMBO', bg: '#7f1d1d', fg: '#ffffff', accent: '#f87171', pos: [16.4, 5.6, -3.2], rotY: -Math.PI / 2 },
      { title: 'MOTUL', bg: '#991b1b', fg: '#ffffff', accent: '#facc15', pos: [16.4, 5.6, 3.2], rotY: -Math.PI / 2 },
    ];
    for (const b of banners) {
      const mat = new THREE.MeshBasicMaterial({ map: createBannerTexture(b.title, b.bg, b.fg, b.accent) });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.15), mat);
      mesh.position.set(...b.pos);
      if (b.rotY) mesh.rotation.y = b.rotY;
      this.group.add(mesh);
    }

    // Center Raised Hydraulic Dyno Lift (y = 1.15)
    const dynoMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.42, metalness: 0.55 });
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x00aacc });

    const dynoDeck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, 3.2), dynoMat);
    dynoDeck.position.set(0, 1.03, -6.2);
    this.group.add(dynoDeck);

    const dynoLegInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.19, 0.92, 12), steelMat, 4);
    [[-1.9, -7.1], [1.9, -7.1], [-1.9, -5.3], [1.9, -5.3]].forEach(([px, pz], i) => {
      dummy.position.set(px, 0.46, pz);
      dummy.updateMatrix();
      dynoLegInst.setMatrixAt(i, dummy.matrix);
    });
    this.group.add(dynoLegInst);
    this.addCollider(0, -6.2, 2.9, 1.65);

    // 4 Raised Side Workshop Platforms + Instanced Support Legs
    const sideStands = this.stands.filter((s) => s.id.startsWith('side-'));
    const legInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 0.71, 10), steelMat, sideStands.length * 4);
    let legIdx = 0;

    for (const stand of sideStands) {
      const [sx, sy, sz] = stand.pos;
      this.addCollider(sx, sz, 1.75, 2.25);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 4.4), steelMat);
      deck.position.set(sx, sy - 0.08, sz);
      deck.rotation.y = stand.rotY * 0.2;

      const edge = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.025, 4.44), trimMat);
      edge.position.set(sx, sy - 0.01, sz);
      edge.rotation.y = stand.rotY * 0.2;
      this.group.add(deck, edge);

      for (const lx of [-1.4, 1.4]) {
        for (const lz of [-1.8, 1.8]) {
          dummy.position.set(sx + lx, (sy - 0.14) * 0.5, sz + lz);
          dummy.updateMatrix();
          legInst.setMatrixAt(legIdx++, dummy.matrix);
        }
      }
    }
    this.group.add(legInst);

    // Olive-Green Mechanic Lockers (1 InstancedMesh)
    const lockerMat = new THREE.MeshStandardMaterial({ color: 0x3f4f3c, roughness: 0.65, metalness: 0.3 });
    const lockerInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 2.5, 0.65), lockerMat, 6);
    for (let i = 0; i < 6; i++) {
      dummy.position.set(-2.2 + i * 0.9, 1.25, -11.9);
      dummy.updateMatrix();
      lockerInst.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(lockerInst);

    // Red Tool Chests (1 InstancedMesh)
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.4 });
    const chestPositions: [number, number, number][] = [
      [-1.5, 0.5, -3.5], [1.5, 0.5, -3.5],
      [4.5, 0.5, -11.6], [5.8, 0.5, -11.6], [7.1, 0.5, -11.6],
      [-7.5, 0.5, -11.6], [-8.8, 0.5, -11.6],
      [-15.6, 0.5, -3.0], [15.6, 0.5, -3.0],
    ];
    const chestInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 1.0, 0.68), redMat, chestPositions.length);
    chestPositions.forEach(([cx, cy, cz], i) => {
      dummy.position.set(cx, cy, cz);
      dummy.updateMatrix();
      chestInst.setMatrixAt(i, dummy.matrix);
      this.addCollider(cx, cz, 0.58, 0.35);
    });
    this.group.add(chestInst);

    // Floor stand colliders (Front Left & Front Right vehicles)
    for (const stand of this.stands.filter((s) => !s.elevated)) {
      this.addCollider(stand.pos[0], stand.pos[2], 1.45, 2.35);
    }

    // Stacked Oil Drums (1 InstancedMesh)
    const drumInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 14), redMat, 8);
    let drumIdx = 0;
    for (const [dx, dz] of [[-14.8, -10.8], [-13.9, -10.8], [14.8, -10.8], [13.9, -10.8]]) {
      for (let h = 0; h < 2; h++) {
        dummy.position.set(dx, 0.45 + h * 0.9, dz);
        dummy.updateMatrix();
        drumInst.setMatrixAt(drumIdx++, dummy.matrix);
      }
    }
    this.group.add(drumInst);

    // Tire Stacks (1 InstancedMesh for all 20 tires)
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.85 });
    const tireStacks: [number, number, number][] = [
      [-15.2, -7.8, 4], [-15.2, 4.8, 3],
      [15.2, -7.8, 4], [15.2, 4.8, 3],
      [-5.6, -11.2, 3], [9.2, -11.2, 3],
    ];
    const tireInst = new THREE.InstancedMesh(new THREE.TorusGeometry(0.33, 0.12, 10, 18), tireMat, 20);
    let tireIdx = 0;
    dummy.rotation.set(Math.PI / 2, 0, 0);
    for (const [tx, tz, count] of tireStacks) {
      for (let t = 0; t < count; t++) {
        dummy.position.set(tx, 0.12 + t * 0.24, tz);
        dummy.updateMatrix();
        tireInst.setMatrixAt(tireIdx++, dummy.matrix);
      }
    }
    dummy.rotation.set(0, 0, 0);
    this.group.add(tireInst);

    // Blue NOS Nitrous Oxide Bottles (1 InstancedMesh)
    const nosMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.75, roughness: 0.2 });
    const nosSpots: [number, number][] = [[-2.6, -4.0], [-2.9, -4.0], [2.6, -4.0], [-7.2, 2.8], [7.2, 2.8]];
    const nosInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.65, 12), nosMat, nosSpots.length);
    nosSpots.forEach(([nx, nz], i) => {
      dummy.position.set(nx, 0.325, nz);
      dummy.updateMatrix();
      nosInst.setMatrixAt(i, dummy.matrix);
    });
    this.group.add(nosInst);

    // Dyno Laptops
    const screenMat = new THREE.MeshBasicMaterial({ map: createDynoScreenTexture() });
    for (const [lx, ly, lz] of [[-1.5, 1.02, -3.5], [1.5, 1.02, -3.5]]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.38), steelMat);
      base.position.set(lx, ly, lz);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.34), screenMat);
      scr.position.set(lx, ly + 0.18, lz - 0.18);
      scr.rotation.x = -0.15;
      this.group.add(base, scr);
    }
  }

  private populateAllStands(): void {
    for (const stand of this.stands) {
      this.mountVehicleOnStand(stand);
    }
  }

  private mountVehicleOnStand(stand: GarageStand): void {
    // Remove previous vehicle on this stand if present
    const oldIdx = this.activeVehicles.findIndex((v) => v.stand.id === stand.id);
    if (oldIdx !== -1) {
      const old = this.activeVehicles[oldIdx];
      if (this.inspected === old) this.inspected = null;
      this.group.remove(old.group);
      old.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      this.activeVehicles.splice(oldIdx, 1);
    }

    const bp = this.catalog.find((b) => b.id === stand.vehicleId) ?? this.catalog[0];
    const built = bp.create();
    const [sx, sy, sz] = stand.pos;
    built.root.position.set(sx, sy + bp.yOffset, sz);
    built.root.rotation.y = stand.rotY;

    if (built.underglow) {
      built.underglow.mesh.visible = this.underglowOn;
      // Keep additive floor glow without extra dynamic PointLight shader overhead
      built.underglow.light.intensity = 0;
    }

    this.group.add(built.root);

    const focusY = bp.kind === 'CAT' ? 0.25 : bp.kind === 'DOG' ? 0.42 : 0.72;
    this.activeVehicles.push({
      stand,
      blueprint: bp,
      group: built.root,
      focusPos: new THREE.Vector3(sx, sy + focusY, sz),
      underglow: built.underglow,
    });
  }

  private enterInspect(v: ActiveStandVehicle): void {
    const canvas = this.ctxRef.renderer.domElement;
    this.wasFpsLockedBeforeInspect = document.pointerLockElement === canvas;
    if (this.wasFpsLockedBeforeInspect) {
      document.exitPointerLock?.();
    }
    this.inspected = v;
    this.selectedStandId = v.stand.id;
    this.inspectYaw = 0.75;
    this.inspectPitch = 0.24;
    this.renderHud();
  }

  private exitInspect(): void {
    const restoreFps = this.wasFpsLockedBeforeInspect;
    this.wasFpsLockedBeforeInspect = false;
    this.inspected = null;
    this.renderHud();
    if (restoreFps) {
      this.ctxRef.renderer.domElement.requestPointerLock?.();
    }
  }

  private renderHud(): void {
    if (this.inspected) {
      const v = this.inspected;
      const bp = v.blueprint;
      const isPet = bp.kind === 'CAT' || bp.kind === 'DOG';
      const specsHtml = isPet
        ? `
              <div><small>${bp.id === 'oreo-cat' ? 'PURR OUTPUT' : 'RAZA'}</small><strong>${bp.stats.power}</strong></div>
              <div><small>${bp.id === 'oreo-cat' ? 'PESO' : 'CARÁCTER'}</small><strong>${bp.stats.torque}</strong></div>
              <div><small>MODO</small><strong>${bp.stats.zeroToHundred}</strong></div>
              <div><small>VELOCIDAD</small><strong>${bp.stats.topSpeed}</strong></div>
              <div class="span-2"><small>DETALLES</small><strong>${bp.stats.engine}</strong></div>
            `
        : `
              <div><small>POWER</small><strong>${bp.stats.power}</strong></div>
              <div><small>TORQUE</small><strong>${bp.stats.torque}</strong></div>
              <div><small>0-100 KM/H</small><strong>${bp.stats.zeroToHundred}</strong></div>
              <div><small>TOP SPEED</small><strong>${bp.stats.topSpeed}</strong></div>
              <div class="span-2"><small>ENGINE</small><strong>${bp.stats.engine}</strong></div>
            `;
      this.ctxRef.hudContainer.innerHTML = `
        <div class="garage-hud">
          <div class="garage-panel">
            <div class="panel-tag">${v.stand.label} // ${bp.subtitle}</div>
            <div class="garage-v-title">${bp.name}</div>
            <div class="garage-specs">
              ${specsHtml}
            </div>
            <div class="garage-btn-row">
              ${v.underglow ? `<button class="g-btn" id="btn-underglow" type="button">NEON UNDERGLOW: ${this.underglowOn ? 'ON' : 'OFF'}</button>` : ''}
              <button class="g-btn active" id="btn-exit-inspect" type="button">← WALK GARAGE [ESC]</button>
            </div>
            <div class="garage-hint">DRAG MOUSE TO ORBIT 360° AROUND VEHICLE</div>
          </div>
        </div>
      `;

      document.getElementById('btn-exit-inspect')?.addEventListener('click', () => {
        this.ctxRef.audio.playClick();
        this.exitInspect();
      });

      document.getElementById('btn-underglow')?.addEventListener('click', (e) => {
        this.ctxRef.audio.playClick();
        this.underglowOn = !this.underglowOn;
        for (const item of this.activeVehicles) {
          if (item.underglow) {
            item.underglow.mesh.visible = this.underglowOn;
            item.underglow.light.intensity = this.underglowOn ? 6 : 0;
          }
        }
        (e.currentTarget as HTMLButtonElement).textContent = `NEON UNDERGLOW: ${this.underglowOn ? 'ON' : 'OFF'}`;
      });
      return;
    }

    const petStandIds = new Set(['oreo-lounge', 'kiara-corner', 'noah-corner', 'minnie-corner']);
    const assignableStands = this.stands.filter((s) => !petStandIds.has(s.id));
    const activeStand = assignableStands.find((s) => s.id === this.selectedStandId) ?? assignableStands[0];
    const standOpts = assignableStands
      .map((s) => `<option value="${s.id}" ${s.id === activeStand.id ? 'selected' : ''}>${s.label}</option>`)
      .join('');
    const vehicleOpts = this.catalog
      .filter((b) => b.kind !== 'CAT' && b.kind !== 'DOG')
      .map((b) => `<option value="${b.id}" ${b.id === activeStand.vehicleId ? 'selected' : ''}>[${b.kind}] ${b.name}</option>`)
      .join('');

    const dockButtons = this.activeVehicles
      .map(
        (v) => `<button class="dock-btn" data-vid="${v.stand.id}" type="button">
          <small>${v.stand.label.split(' · ')[0]} · ${v.blueprint.kind}</small>
          <strong>${v.blueprint.name}</strong>
        </button>`
      )
      .join('');

    this.ctxRef.hudContainer.innerHTML = `
      <div class="fps-crosshair hidden" id="fps-crosshair"></div>

      <div class="garage-stand-bar">
        <div class="panel-tag" style="margin-bottom: 6px;">STAND ASSIGNMENT // PLACE ANY VEHICLE</div>
        <div class="stand-selects">
          <select id="stand-slot-select" class="circuit-select" aria-label="Select stand">${standOpts}</select>
          <select id="stand-vehicle-select" class="circuit-select" aria-label="Select vehicle">${vehicleOpts}</select>
        </div>
      </div>

      <div class="garage-walk-hud">
        <div class="garage-prompt hidden" id="garage-prompt"></div>
        <div class="garage-walk-hint">
          <span>WASD</span> WALK &nbsp;|&nbsp; <span>CLICK FLOOR</span> FPS MOUSE LOOK (ESC TO UNLOCK) &nbsp;|&nbsp; <span>CLICK VEHICLE</span> INSPECT
        </div>
        <div class="garage-dock">${dockButtons}</div>
      </div>
    `;

    const slotSel = document.getElementById('stand-slot-select') as HTMLSelectElement | null;
    const vehSel = document.getElementById('stand-vehicle-select') as HTMLSelectElement | null;

    slotSel?.addEventListener('change', () => {
      this.ctxRef.audio.playClick();
      this.selectedStandId = slotSel.value;
      const st = this.stands.find((s) => s.id === this.selectedStandId);
      if (st && vehSel) vehSel.value = st.vehicleId;
      slotSel.blur();
    });

    vehSel?.addEventListener('change', () => {
      this.ctxRef.audio.playClick();
      const st = this.stands.find((s) => s.id === this.selectedStandId);
      if (st) {
        st.vehicleId = vehSel.value;
        this.mountVehicleOnStand(st);
        this.renderHud();
      }
      vehSel.blur();
    });

    this.ctxRef.hudContainer.querySelectorAll<HTMLButtonElement>('.dock-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => this.ctxRef.audio.playHover());
      btn.addEventListener('click', () => {
        this.ctxRef.audio.playClick();
        const found = this.activeVehicles.find((v) => v.stand.id === btn.dataset.vid);
        if (found) this.enterInspect(found);
      });
    });
  }

  public update(dt: number, _elapsed: number, ctx: EngineContext): void {
    if (this.inspected) {
      const target = this.inspected.focusPos;
      const dist = this.inspected.blueprint.inspectDist;
      const isPetInspect = this.inspected.blueprint.kind === 'CAT' || this.inspected.blueprint.kind === 'DOG';
      const cx = target.x + Math.sin(this.inspectYaw) * Math.cos(this.inspectPitch) * dist;
      const cy = target.y + Math.sin(this.inspectPitch) * dist + (isPetInspect ? 0.14 : 0.35);
      const cz = target.z + Math.cos(this.inspectYaw) * Math.cos(this.inspectPitch) * dist;

      ctx.camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 6));
      ctx.camera.lookAt(target);
      return;
    }

    const forward = new THREE.Vector3(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
    const right = new THREE.Vector3(Math.cos(this.walkYaw), 0, -Math.sin(this.walkYaw));
    const move = new THREE.Vector3();

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(forward);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(forward);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(dt * 5.6);

      // Axis-separated AABB collision for smooth sliding along cars & platforms
      const nextX = THREE.MathUtils.clamp(this.walkPos.x + move.x, -15.0, 15.0);
      const hitX = this.colliders.some(
        (c) => nextX > c.minX && nextX < c.maxX && this.walkPos.z > c.minZ && this.walkPos.z < c.maxZ
      );
      if (!hitX) this.walkPos.x = nextX;

      const nextZ = THREE.MathUtils.clamp(this.walkPos.z + move.z, -11.0, 12.0);
      const hitZ = this.colliders.some(
        (c) => this.walkPos.x > c.minX && this.walkPos.x < c.maxX && nextZ > c.minZ && nextZ < c.maxZ
      );
      if (!hitZ) this.walkPos.z = nextZ;
    }

    ctx.camera.position.lerp(this.walkPos, Math.min(1, dt * 10));
    const lookTarget = new THREE.Vector3(
      this.walkPos.x - Math.sin(this.walkYaw) * 4,
      this.walkPos.y + Math.sin(this.walkPitch) * 4,
      this.walkPos.z - Math.cos(this.walkYaw) * 4
    );
    ctx.camera.lookAt(lookTarget);

    let closest: ActiveStandVehicle | null = null;
    let bestDist = 4.4;
    for (const v of this.activeVehicles) {
      const d = this.walkPos.distanceTo(v.focusPos);
      if (d < bestDist) {
        bestDist = d;
        closest = v;
      }
    }
    this.nearestVehicle = closest;

    const promptEl = document.getElementById('garage-prompt');
    if (promptEl) {
      if (closest) {
        promptEl.classList.remove('hidden');
        promptEl.textContent = `PRESS [E] OR CLICK TO INSPECT: ${closest.blueprint.name}`;
      } else {
        promptEl.classList.add('hidden');
      }
    }
  }

  public dispose(ctx: EngineContext): void {
    ctx.audio.setGarageMusic(false);
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    const cursorEl = document.getElementById('custom-cursor');
    if (cursorEl) cursorEl.style.display = '';

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    ctx.renderer.domElement.removeEventListener('click', this.onCanvasClick);

    ctx.hudContainer.innerHTML = '';
    ctx.scene.environment = null;
    ctx.scene.environmentIntensity = 1.0;
    this.envRT?.dispose();
    this.envRT = null;

    ctx.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.group.clear();
  }
}
