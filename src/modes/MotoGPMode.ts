import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AppMode, EngineContext } from '../core/types';
import { buildYamahaM1, YamahaM1Parts } from '../models/YamahaM1';
import { buildCircuit, BuiltCircuit, MOTOGP_CIRCUITS } from '../data/circuits';
import { MOTOGP_RIDERS, RiderLivery } from '../data/riders';

type CamView = 'aero' | 'front' | 'side' | 'tail';

const CAM_PRESETS: Record<CamView, { pos: [number, number, number]; look: [number, number, number] }> = {
  aero: { pos: [2.35, 0.85, 2.55], look: [0, -0.12, 0.0] },
  front: { pos: [0.35, 0.55, 2.65], look: [0, -0.05, 0.15] },
  side: { pos: [3.15, 0.32, 0.0], look: [0, -0.14, 0.0] },
  tail: { pos: [-1.75, 0.78, -2.35], look: [0, -0.10, 0.05] },
};

const BEST_LAP_STORAGE_PREFIX = 'apex_motogp_best_lap_';

function formatLapTime(ms: number): string {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export class MotoGPMode implements AppMode {
  public readonly id = 'motogp' as const;
  public readonly label = 'MOTOGP // YZR-M1 #20';

  private group = new THREE.Group();
  private bike!: YamahaM1Parts;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private aeroParticles!: THREE.Points;
  private particleVelocities!: Float32Array;
  private floorGrid!: THREE.GridHelper;

  private circuit: BuiltCircuit = buildCircuit(MOTOGP_CIRCUITS[0]);
  private rider: RiderLivery = MOTOGP_RIDERS[0];

  // Simulation state
  private speed = 0; // km/h (starts stopped!)
  private leanAngle = 0; // degrees
  private trackProgress = 0; // 0..1 around circuit
  private lapStarted = false;
  private lapTimeMs = 0;
  private lastLapMs: number | null = null;
  private bestLapMs: number | null = null;
  private lapBannerTimer = 0;
  private lapBannerText = '';

  private crashed = false;
  private crashSide = 1;
  private gripLoad = 0; // 0..1+ (above 1.0 builds crash risk)
  private overloadTimer = 0;

  // Controls
  private throttlePressed = false;
  private brakePressed = false;
  private camView: CamView = 'aero';

  private keyHandlerDown = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      this.throttlePressed = true;
    }
    if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'KeyB') {
      this.brakePressed = true;
    }
    if (e.code === 'KeyR') {
      this.resetSession();
    }
  };

  private keyHandlerUp = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      this.throttlePressed = false;
    }
    if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'KeyB') {
      this.brakePressed = false;
    }
  };

  private contextMenuHandler = (e: MouseEvent) => {
    e.preventDefault();
  };

  private mouseDownHandler = (e: MouseEvent) => {
    if (e.button === 2) this.brakePressed = true;
  };

  private mouseUpHandler = (e: MouseEvent) => {
    if (e.button === 2) this.brakePressed = false;
  };

  private resetSession(): void {
    this.speed = 0;
    this.leanAngle = 0;
    this.trackProgress = 0;
    this.lapStarted = false;
    this.lapTimeMs = 0;
    this.crashed = false;
    this.gripLoad = 0;
    this.overloadTimer = 0;
    this.bike.root.rotation.set(0, 0, 0);
    this.bike.root.position.set(0, 0, 0);
  }

  private loadBestLapForCircuit(circuitId: string): void {
    const saved = localStorage.getItem(`${BEST_LAP_STORAGE_PREFIX}${circuitId}`);
    this.bestLapMs = saved ? Number(saved) : null;
  }

  private selectCircuit(circuitId: string): void {
    const def = MOTOGP_CIRCUITS.find((c) => c.id === circuitId) ?? MOTOGP_CIRCUITS[0];
    this.circuit = buildCircuit(def);
    this.loadBestLapForCircuit(def.id);
    this.lastLapMs = null;
    this.lapBannerTimer = 0;
    this.resetSession();

    const bgPath = document.getElementById('circuit-bg-path');
    const dashPath = document.getElementById('circuit-dash-path');
    const startLine = document.getElementById('circuit-start-line');
    const bestEl = document.getElementById('moto-best-lap');
    const dotEl = document.getElementById('circuit-dot');

    if (bgPath) bgPath.setAttribute('d', this.circuit.svgPath);
    if (dashPath) dashPath.setAttribute('d', this.circuit.svgPath);
    if (startLine) {
      startLine.setAttribute('x1', this.circuit.startLine.x1.toFixed(1));
      startLine.setAttribute('y1', this.circuit.startLine.y1.toFixed(1));
      startLine.setAttribute('x2', this.circuit.startLine.x2.toFixed(1));
      startLine.setAttribute('y2', this.circuit.startLine.y2.toFixed(1));
    }
    if (bestEl) bestEl.textContent = this.bestLapMs ? formatLapTime(this.bestLapMs) : '--:--.---';
    if (dotEl) {
      const pt = this.circuit.samples[0];
      dotEl.setAttribute('cx', pt.x.toFixed(1));
      dotEl.setAttribute('cy', pt.y.toFixed(1));
    }
  }

  private selectRider(riderId: string): void {
    const next = MOTOGP_RIDERS.find((r) => r.id === riderId) ?? MOTOGP_RIDERS[0];
    this.rider = next;

    // Dispose old bike meshes/materials and mount the new rider livery
    this.group.remove(this.bike.root);
    this.bike.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });

    this.bike = buildYamahaM1(this.rider);
    this.group.add(this.bike.root);

    const tagEl = document.getElementById('moto-rider-tag');
    if (tagEl) {
      tagEl.textContent = `${this.rider.bikeName} // #${this.rider.number} ${this.rider.name}`;
    }
  }

  public init(ctx: EngineContext): void {
    this.loadBestLapForCircuit(this.circuit.def.id);
    this.lastLapMs = null;
    this.lapBannerTimer = 0;

    ctx.scene.background = new THREE.Color(0x04070e);
    ctx.scene.fog = new THREE.FogExp2(0x04070e, 0.042);

    const pmrem = new THREE.PMREMGenerator(ctx.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    ctx.scene.environment = this.envRT.texture;
    ctx.scene.environmentIntensity = 0.85;
    roomEnv.dispose();
    pmrem.dispose();

    ctx.camera.position.set(...CAM_PRESETS.aero.pos);
    ctx.camera.fov = 52;
    ctx.camera.updateProjectionMatrix();

    window.addEventListener('keydown', this.keyHandlerDown);
    window.addEventListener('keyup', this.keyHandlerUp);
    window.addEventListener('contextmenu', this.contextMenuHandler);
    window.addEventListener('mousedown', this.mouseDownHandler);
    window.addEventListener('mouseup', this.mouseUpHandler);

    const ambient = new THREE.AmbientLight(0x334466, 0.8);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(3.5, 5.5, 4.0);
    const blueRim = new THREE.DirectionalLight(0x0088ff, 2.2);
    blueRim.position.set(-4.0, 2.5, -2.5);
    const redRim = new THREE.DirectionalLight(0xff1834, 1.4);
    redRim.position.set(2.5, 1.0, -4.0);
    this.group.add(ambient, keyLight, blueRim, redRim);

    this.bike = buildYamahaM1(this.rider);
    this.group.add(this.bike.root);
    this.resetSession();

    this.floorGrid = new THREE.GridHelper(60, 60, 0x0066ff, 0x0c1626);
    this.floorGrid.position.y = -0.6;
    (this.floorGrid.material as THREE.Material).transparent = true;
    (this.floorGrid.material as THREE.Material).opacity = 0.42;
    this.group.add(this.floorGrid);

    const count = 6000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.particleVelocities = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 7.0;
      positions[i * 3 + 1] = Math.random() * 3.2 - 0.55;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
      this.particleVelocities[i] = 0.7 + Math.random() * 0.6;

      const t = Math.random();
      colors[i * 3] = t > 0.86 ? 1.0 : 0.05;
      colors[i * 3 + 1] = t > 0.86 ? 0.15 : 0.65;
      colors[i * 3 + 2] = t > 0.86 ? 0.25 : 1.0;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const pMat = new THREE.PointsMaterial({
      size: 0.028,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });

    this.aeroParticles = new THREE.Points(pGeo, pMat);
    this.group.add(this.aeroParticles);

    ctx.scene.add(this.group);

    const startPt = this.circuit.samples[0];
    const circuitOptions = MOTOGP_CIRCUITS.map(
      (c) => `<option value="${c.id}" ${c.id === this.circuit.def.id ? 'selected' : ''}>${c.name} (${c.country}) · ${(c.lengthMeters / 1000).toFixed(2)} KM</option>`
    ).join('');

    const teams = Array.from(new Set(MOTOGP_RIDERS.map((r) => r.team)));
    const riderOptions = teams
      .map((team) => {
        const opts = MOTOGP_RIDERS.filter((r) => r.team === team)
          .map(
            (r) =>
              `<option value="${r.id}" ${r.id === this.rider.id ? 'selected' : ''}>#${r.number} ${r.name} · ${r.bikeName}</option>`
          )
          .join('');
        return `<optgroup label="${team}">${opts}</optgroup>`;
      })
      .join('');

    ctx.hudContainer.innerHTML = `
      <div class="moto-hud">
        <div class="moto-panel moto-left">
          <div class="panel-tag" id="moto-rider-tag">${this.rider.bikeName} // #${this.rider.number} ${this.rider.name}</div>
          <select id="rider-select" class="circuit-select" aria-label="Select rider">
            ${riderOptions}
          </select>
          <div class="moto-speed-row">
            <span class="moto-speed" id="moto-speed">0</span>
            <span class="moto-unit">KM/H</span>
          </div>
          <div class="moto-rpm-wrap">
            <div class="moto-rpm-label">
              <span>INLINE-4 CROSSPLANE RPM</span>
              <span id="moto-gear">GEAR N</span>
            </div>
            <div class="moto-rpm-bar"><div class="moto-rpm-fill" id="moto-rpm-fill"></div></div>
          </div>
          <div class="moto-stats-grid">
            <div><small>LEAN ANGLE</small><strong id="moto-lean">0.0°</strong></div>
            <div><small>TYRE GRIP</small><strong id="moto-grip">0%</strong></div>
            <div><small>CORNER LIMIT</small><strong id="moto-corner-limit">358 KM/H</strong></div>
          </div>
          <div class="moto-cam-bar" id="moto-cam-bar">
            <button class="cam-btn active" data-cam="aero" type="button">3/4 AERO</button>
            <button class="cam-btn" data-cam="front" type="button">FRONT #20</button>
            <button class="cam-btn" data-cam="side" type="button">SIDE PROFILE</button>
            <button class="cam-btn" data-cam="tail" type="button">TAIL / EXHAUST</button>
          </div>
          <div class="moto-controls-hint">
            <span>CLICK/SPACE</span> THROTTLE &nbsp;|&nbsp; <span>R-CLICK/S</span> BRAKE &nbsp;|&nbsp; <span>MOUSE X</span> LEAN &nbsp;|&nbsp; <span>R</span> RESTART
          </div>
        </div>

        <div class="moto-top-assist" id="moto-top-assist">
          <div class="assist-dir" id="assist-dir">STRAIGHT // FULL THROTTLE</div>
          <div class="assist-grip-wrap">
            <span class="assist-grip-label">TYRE GRIP <strong id="assist-grip-val">0%</strong></span>
            <div class="assist-grip-bar"><div class="assist-grip-fill" id="assist-grip-fill"></div></div>
          </div>
        </div>

        <div class="moto-status-banner hidden" id="moto-banner"></div>

        <div class="moto-panel moto-right">
          <div class="panel-tag">CIRCUIT TELEMETRY // CHAMPIONSHIP</div>
          <select id="circuit-select" class="circuit-select" aria-label="Select circuit">
            ${circuitOptions}
          </select>
          <div class="lap-times-row">
            <div><small>LAP</small><strong id="moto-lap-time">00:00.000</strong></div>
            <div><small>BEST</small><strong id="moto-best-lap">${this.bestLapMs ? formatLapTime(this.bestLapMs) : '--:--.---'}</strong></div>
          </div>
          <svg class="circuit-svg" viewBox="0 0 220 130" fill="none">
            <path id="circuit-bg-path" d="${this.circuit.svgPath}" stroke="rgba(0,136,255,0.28)" stroke-width="5" />
            <path id="circuit-dash-path" d="${this.circuit.svgPath}" stroke="#0088ff" stroke-width="2" stroke-dasharray="10 5" />
            <line id="circuit-start-line" x1="${this.circuit.startLine.x1.toFixed(1)}" y1="${this.circuit.startLine.y1.toFixed(1)}" x2="${this.circuit.startLine.x2.toFixed(1)}" y2="${this.circuit.startLine.y2.toFixed(1)}" stroke="#ffffff" stroke-width="2.5" />
            <circle id="circuit-dot" cx="${startPt.x.toFixed(1)}" cy="${startPt.y.toFixed(1)}" r="5.5" fill="#ff1834" stroke="#ffffff" stroke-width="1.5" />
          </svg>
          <div class="lean-gauge">
            <div class="lean-arc"></div>
            <div class="lean-needle" id="lean-needle"></div>
          </div>
        </div>
      </div>
    `;

    const circuitSelect = document.getElementById('circuit-select') as HTMLSelectElement | null;
    if (circuitSelect) {
      circuitSelect.addEventListener('pointerdown', (e) => e.stopPropagation());
      circuitSelect.addEventListener('mousedown', (e) => e.stopPropagation());
      circuitSelect.addEventListener('change', () => {
        ctx.audio.playClick();
        this.selectCircuit(circuitSelect.value);
        circuitSelect.blur();
      });
    }

    const riderSelect = document.getElementById('rider-select') as HTMLSelectElement | null;
    if (riderSelect) {
      riderSelect.addEventListener('pointerdown', (e) => e.stopPropagation());
      riderSelect.addEventListener('mousedown', (e) => e.stopPropagation());
      riderSelect.addEventListener('change', () => {
        ctx.audio.playClick();
        this.selectRider(riderSelect.value);
        riderSelect.blur();
      });
    }

    const camBtns = ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.cam-btn');
    camBtns.forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        ctx.audio.playClick();
        this.camView = btn.dataset.cam as CamView;
        camBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  }

  public update(dt: number, elapsed: number, ctx: EngineContext): void {
    const gas = !this.crashed && (ctx.pointerPressed || this.throttlePressed);
    const brake = !this.crashed && this.brakePressed;

    // 1. Speed & Acceleration Physics
    if (this.crashed) {
      this.speed = Math.max(0, this.speed - dt * 190);
    } else if (brake) {
      this.speed = Math.max(0, this.speed - dt * 245);
    } else if (gas) {
      // Realistic MotoGP torque curve (fast off the line, tapering near 358 km/h)
      const accel = 115 * (1 - this.speed / 390);
      this.speed = Math.min(358, this.speed + dt * accel);
    } else {
      // Engine braking + aero drag
      const drag = 14 + (this.speed * this.speed) * 0.00045;
      this.speed = Math.max(0, this.speed - dt * drag);
    }

    const speedNorm = THREE.MathUtils.clamp(this.speed / 358, 0, 1);

    // 2. Lean Angle & Crash Physics
    if (!this.crashed) {
      const targetLean = -ctx.pointer.x * 62;
      this.leanAngle += (targetLean - this.leanAngle) * Math.min(1, dt * 6.5);
      this.bike.root.rotation.z = THREE.MathUtils.degToRad(this.leanAngle);
      this.bike.root.position.y = this.speed > 2 ? Math.sin(elapsed * 8) * 0.005 * (0.4 + speedNorm) : 0;
    } else {
      // Crashed lowside/highside pose
      const crashTargetRad = THREE.MathUtils.degToRad(this.crashSide * 82);
      this.bike.root.rotation.z += (crashTargetRad - this.bike.root.rotation.z) * Math.min(1, dt * 8);
      this.bike.root.position.y += (-0.28 - this.bike.root.position.y) * Math.min(1, dt * 8);
    }

    // 3. Circuit Position, Curvature & Grip Check
    const samples = this.circuit.samples;
    const sampleIdx = Math.floor(this.trackProgress * samples.length) % samples.length;
    const currSample = samples[sampleIdx];
    const absCurv = Math.abs(currSample.curvature);

    // Corner speed limit calibrated for SVG spline curvature (0.007..0.035)
    const cornerMaxSpeed = absCurv < 0.008
      ? 358
      : THREE.MathUtils.clamp(24 / Math.sqrt(absCurv), 130, 325);

    // Look ahead ~7% of track to warn about upcoming corner
    const lookAheadIdx = Math.floor(((this.trackProgress + 0.07) % 1) * samples.length);
    const aheadSample = samples[lookAheadIdx];
    const aheadCurv = Math.abs(aheadSample.curvature);

    if (!this.crashed && this.speed > 20) {
      const turnDir = Math.sign(currSample.curvature);
      const requiredLean = THREE.MathUtils.clamp(
        turnDir * (this.speed / cornerMaxSpeed) * 40,
        -55,
        55
      );

      const speedRatio = this.speed / cornerMaxSpeed;
      const leanError = Math.abs(this.leanAngle - requiredLean) / 80;

      if (absCurv >= 0.008) {
        // In a corner: braking to near cornerMaxSpeed keeps grip safe; blasting in at 300+ crashes
        this.gripLoad = speedRatio * (0.68 + leanError * 0.28);
      } else {
        // On a straight: leaning hard (>38 deg) without cornering force tips the bike over
        const absLean = Math.abs(this.leanAngle);
        this.gripLoad = absLean > 38
          ? 1.16 + (absLean - 38) * 0.03
          : (absLean / 38) * 0.72;
      }

      if (this.gripLoad > 1.15) {
        this.overloadTimer += dt;
        if (this.overloadTimer > 0.70) {
          this.crashed = true;
          this.crashSide = this.leanAngle >= 0 ? 1 : -1;
          ctx.audio.playCrash();
        }
      } else {
        this.overloadTimer = Math.max(0, this.overloadTimer - dt * 2.5);
      }
    } else if (!this.crashed) {
      this.gripLoad = 0;
      this.overloadTimer = 0;
    }

    // Advance along circuit
    const metersPerSec = (this.speed * 1000) / 3600;
    if (this.speed > 2 && !this.crashed) {
      if (!this.lapStarted) {
        this.lapStarted = true;
        this.lapTimeMs = 0;
      }
      this.lapTimeMs += dt * 1000;
      const prevProgress = this.trackProgress;
      this.trackProgress += (metersPerSec * dt) / this.circuit.def.lengthMeters;

      // Lap completed!
      if (this.trackProgress >= 1.0) {
        this.trackProgress -= 1.0;
        if (prevProgress > 0.75 && this.lapTimeMs > 5000) {
          this.lastLapMs = this.lapTimeMs;
          const isRecord = this.bestLapMs === null || this.lastLapMs < this.bestLapMs;
          if (isRecord) {
            this.bestLapMs = this.lastLapMs;
            localStorage.setItem(`${BEST_LAP_STORAGE_PREFIX}${this.circuit.def.id}`, String(Math.round(this.bestLapMs)));
          }
          this.lapBannerText = isRecord
            ? `NEW LAP RECORD // ${formatLapTime(this.lastLapMs)}`
            : `LAP COMPLETED // ${formatLapTime(this.lastLapMs)}`;
          this.lapBannerTimer = 4.0;
          this.lapTimeMs = 0;
        }
      }
    }

    if (this.lapBannerTimer > 0) {
      this.lapBannerTimer = Math.max(0, this.lapBannerTimer - dt);
    }

    // 4. Wheel Spin & Brake Disc Thermal Glow
    const wheelSpin = dt * (speedNorm * 52);
    this.bike.frontWheel.rotation.x += wheelSpin;
    this.bike.rearWheel.rotation.x += wheelSpin;

    const discMat = this.bike.brakeDiscs[0]?.material as THREE.MeshStandardMaterial | undefined;
    if (discMat) {
      const targetEmissive = brake && this.speed > 35 ? 1.1 : 0.0;
      discMat.emissive.setHex(0xff3300);
      discMat.emissiveIntensity += (targetEmissive - discMat.emissiveIntensity) * Math.min(1, dt * 8);
    }

    // 5. Wind Tunnel Particles
    const posAttr = this.aeroParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const flowSpeed = 1.5 + speedNorm * 56;

    for (let i = 0; i < this.particleVelocities.length; i++) {
      const idx = i * 3;
      arr[idx + 2] -= dt * flowSpeed * this.particleVelocities[i];

      const dx = arr[idx];
      const dy = arr[idx + 1];
      const dz = arr[idx + 2];
      if (Math.abs(dz) < 1.3 && Math.abs(dx) < 0.7 && dy > -0.45 && dy < 0.8) {
        arr[idx] += Math.sign(dx || 0.1) * dt * (0.4 + speedNorm * 2.8);
        arr[idx + 1] += dt * (0.2 + speedNorm * 1.6);
      }

      if (arr[idx + 2] < -12) {
        arr[idx + 2] = 12;
        arr[idx] = (Math.random() - 0.5) * 7.0;
        arr[idx + 1] = Math.random() * 3.2 - 0.55;
      }
    }
    posAttr.needsUpdate = true;

    this.floorGrid.position.z = (((this.floorGrid.position.z - dt * flowSpeed * 0.35 + 100) % 1) - 0.5);

    // 6. Camera & PostFX
    const preset = CAM_PRESETS[this.camView];
    const targetFov = 50 + speedNorm * 28;
    ctx.camera.fov += (targetFov - ctx.camera.fov) * Math.min(1, dt * 5);
    ctx.camera.updateProjectionMatrix();

    const shake = (this.crashed && this.speed > 5 ? 0.06 : speedNorm * 0.018);
    const targetCamX = preset.pos[0] + ctx.pointer.x * 0.32 + (Math.random() - 0.5) * shake;
    const targetCamY = preset.pos[1] + ctx.pointer.y * 0.22 + (Math.random() - 0.5) * shake;
    const targetCamZ = preset.pos[2];

    ctx.camera.position.x += (targetCamX - ctx.camera.position.x) * Math.min(1, dt * 4.5);
    ctx.camera.position.y += (targetCamY - ctx.camera.position.y) * Math.min(1, dt * 4.5);
    ctx.camera.position.z += (targetCamZ - ctx.camera.position.z) * Math.min(1, dt * 4.5);
    ctx.camera.lookAt(...preset.look);

    ctx.setPostFX({
      chromaticAberration: this.crashed ? 0.008 : 0.0015 + speedNorm * 0.0085,
      bloomStrength: 0.28 + speedNorm * 0.35,
      vignette: this.crashed ? 0.65 : 0.32 + speedNorm * 0.22,
      filmGrain: 0.02 + speedNorm * 0.025,
      glitchIntensity: this.crashed && this.speed > 10 ? 0.35 : 0,
      scanlineIntensity: 0,
      amberTint: 0,
    });

    // 7. Audio & HUD Updates
    const gear = this.speed < 3 ? 'N' : String(Math.min(6, Math.max(1, Math.floor(1 + speedNorm * 5.6))));
    const rpmNorm = this.speed < 3 ? 0.14 : 0.32 + ((speedNorm * 5.6) % 1) * 0.68;
    ctx.audio.setMotoEngine(!this.crashed && this.speed > 1, speedNorm, rpmNorm);

    const speedEl = document.getElementById('moto-speed');
    const gearEl = document.getElementById('moto-gear');
    const rpmEl = document.getElementById('moto-rpm-fill');
    const leanEl = document.getElementById('moto-lean');
    const gripEl = document.getElementById('moto-grip');
    const limitEl = document.getElementById('moto-corner-limit');
    const needleEl = document.getElementById('lean-needle');
    const dotEl = document.getElementById('circuit-dot');
    const lapEl = document.getElementById('moto-lap-time');
    const bestEl = document.getElementById('moto-best-lap');
    const bannerEl = document.getElementById('moto-banner');
    const assistDirEl = document.getElementById('assist-dir');
    const assistGripValEl = document.getElementById('assist-grip-val');
    const assistGripFillEl = document.getElementById('assist-grip-fill');

    const gripPct = Math.min(125, Math.round((this.gripLoad / 1.15) * 100));

    if (speedEl) speedEl.textContent = Math.round(this.speed).toString();
    if (gearEl) gearEl.textContent = `GEAR ${gear}`;
    if (rpmEl) rpmEl.style.width = `${Math.round(rpmNorm * 100)}%`;
    if (leanEl) leanEl.textContent = `${Math.abs(this.leanAngle).toFixed(1)}°`;
    if (gripEl) {
      gripEl.textContent = `${gripPct}%`;
      gripEl.style.color = gripPct > 90 ? '#ff1834' : gripPct > 65 ? '#ff9e3b' : '#00eaff';
    }
    if (assistGripValEl) {
      assistGripValEl.textContent = `${gripPct}%`;
      assistGripValEl.style.color = gripPct > 90 ? '#ff1834' : gripPct > 65 ? '#ff9e3b' : '#00eaff';
    }
    if (assistGripFillEl) {
      assistGripFillEl.style.width = `${Math.min(100, gripPct)}%`;
      assistGripFillEl.style.background =
        gripPct > 90
          ? '#ff1834'
          : gripPct > 65
            ? 'linear-gradient(90deg, #00eaff, #ff9e3b)'
            : '#00eaff';
    }

    const displayCurv = absCurv >= 0.008 ? absCurv : aheadCurv;
    const displayLimit = displayCurv < 0.008 ? 358 : THREE.MathUtils.clamp(24 / Math.sqrt(displayCurv), 130, 325);
    const activeTurn = absCurv >= 0.008 ? currSample.curvature : aheadCurv >= 0.008 ? aheadSample.curvature : 0;

    if (assistDirEl) {
      if (this.crashed) {
        assistDirEl.textContent = 'CRASH // PRESS [R]';
        assistDirEl.className = 'assist-dir danger';
      } else if (absCurv >= 0.008) {
        const overSpeed = this.speed > cornerMaxSpeed * 1.05;
        const dirText = currSample.curvature > 0 ? '◀ LEAN LEFT' : 'LEAN RIGHT ▶';
        assistDirEl.textContent = overSpeed ? `${dirText} · BRAKE!` : `${dirText} · ${Math.round(cornerMaxSpeed)} KM/H`;
        assistDirEl.className = overSpeed ? 'assist-dir danger' : 'assist-dir turn';
      } else if (aheadCurv >= 0.008) {
        const nextText = aheadSample.curvature > 0 ? 'NEXT: ◀ LEFT' : 'NEXT: RIGHT ▶';
        assistDirEl.textContent = `${nextText} · ${Math.round(displayLimit)} KM/H`;
        assistDirEl.className = 'assist-dir warn';
      } else {
        assistDirEl.textContent = 'STRAIGHT // FULL THROTTLE';
        assistDirEl.className = 'assist-dir';
      }
    }

    if (limitEl) {
      const turnHint = activeTurn === 0 ? '' : activeTurn > 0 ? ' ◀' : ' ▶';
      limitEl.textContent = `${Math.round(displayLimit)} KM/H${turnHint}`;
    }
    if (needleEl) needleEl.style.transform = `translateX(-50%) rotate(${-this.leanAngle}deg)`;

    if (dotEl) {
      const ptIdx = Math.floor(this.trackProgress * samples.length) % samples.length;
      const pt = samples[ptIdx];
      dotEl.setAttribute('cx', pt.x.toFixed(1));
      dotEl.setAttribute('cy', pt.y.toFixed(1));
    }

    if (lapEl) lapEl.textContent = formatLapTime(this.lapTimeMs);
    if (bestEl && this.bestLapMs !== null) bestEl.textContent = formatLapTime(this.bestLapMs);

    if (bannerEl) {
      if (this.crashed) {
        bannerEl.classList.remove('hidden', 'record');
        bannerEl.classList.add('crash');
        bannerEl.textContent = 'CRASH // LOWSIDE — PRESS [R] TO RESTART';
      } else if (this.lapBannerTimer > 0) {
        bannerEl.classList.remove('hidden', 'crash');
        bannerEl.classList.add('record');
        bannerEl.textContent = this.lapBannerText;
      } else {
        bannerEl.classList.add('hidden');
      }
    }
  }

  public dispose(ctx: EngineContext): void {
    window.removeEventListener('keydown', this.keyHandlerDown);
    window.removeEventListener('keyup', this.keyHandlerUp);
    window.removeEventListener('contextmenu', this.contextMenuHandler);
    window.removeEventListener('mousedown', this.mouseDownHandler);
    window.removeEventListener('mouseup', this.mouseUpHandler);
    ctx.audio.setMotoEngine(false);
    ctx.hudContainer.innerHTML = '';
    ctx.scene.environment = null;
    ctx.scene.environmentIntensity = 1.0;
    this.envRT?.dispose();
    this.envRT = null;
    ctx.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.group.clear();
  }
}
