import * as THREE from 'three';
import { AppMode, EngineContext } from '../core/types';

type ShaderPreset = 'carbon' | 'holographic' | 'anodized' | 'laser';
type ShapePreset = 'speedform' | 'helmet' | 'torus';

export class GarageMode implements AppMode {
  public readonly id = 'garage' as const;
  public readonly label = 'GARAGE // MATERIAL LAB';

  private group = new THREE.Group();
  private heroMesh!: THREE.Mesh;
  private pedestalRing!: THREE.Mesh;
  private cursorLight!: THREE.PointLight;
  private shaderMat!: THREE.ShaderMaterial;

  private activeShader: ShaderPreset = 'carbon';
  private activeShape: ShapePreset = 'speedform';

  public init(ctx: EngineContext): void {
    ctx.scene.background = new THREE.Color(0x05070c);
    ctx.scene.fog = new THREE.FogExp2(0x05070c, 0.06);
    ctx.camera.fov = 48;
    ctx.camera.updateProjectionMatrix();
    ctx.camera.position.set(0, 1.35, 4.6);

    ctx.setPostFX({
      chromaticAberration: 0.0015,
      vignette: 0.42,
      filmGrain: 0.025,
      glitchIntensity: 0.0,
      scanlineIntensity: 0.0,
      amberTint: 0.0,
      bloomStrength: 0.65,
    });

    // Showroom Lighting
    const ambient = new THREE.AmbientLight(0x1b2436, 1.5);
    const topSpot = new THREE.SpotLight(0xffffff, 24, 15, Math.PI / 4, 0.5, 1.2);
    topSpot.position.set(0, 5.5, 1.5);

    this.cursorLight = new THREE.PointLight(0x00eaff, 14, 10, 1.5);
    this.cursorLight.position.set(2, 1.5, 2.5);
    this.group.add(ambient, topSpot, this.cursorLight);

    // Reflective Showroom Floor
    const floorGeo = new THREE.CircleGeometry(12, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x070a10,
      metalness: 0.92,
      roughness: 0.16,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.25;
    this.group.add(floor);

    const grid = new THREE.GridHelper(20, 28, 0x00eaff, 0x0f1726);
    grid.position.y = -1.24;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    this.group.add(grid);

    // Pedestal neon ring
    const ringGeo = new THREE.TorusGeometry(1.55, 0.015, 12, 96);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00eaff });
    this.pedestalRing = new THREE.Mesh(ringGeo, ringMat);
    this.pedestalRing.rotation.x = Math.PI / 2;
    this.pedestalRing.position.y = -1.22;
    this.group.add(this.pedestalRing);

    // Custom Multi-Mode Material Shader
    this.shaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMode: { value: 0 }, // 0: carbon, 1: holographic, 2: anodized, 3: laser
        uLightPos: { value: new THREE.Vector3(2, 1.5, 2.5) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform int uMode;
        uniform vec3 uLightPos;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        vec3 rainbow(float t) {
          return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
        }

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uLightPos - vWorldPos);
          vec3 H = normalize(V + L);

          float diff = max(dot(N, L), 0.0);
          float spec = pow(max(dot(N, H), 0.0), 48.0);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

          vec3 col = vec3(0.0);

          if (uMode == 0) {
            // 0: Carbon Fiber Twill Weave + Clearcoat
            vec2 weaveUv = vUv * vec2(48.0, 48.0);
            float diag = sin(weaveUv.x + weaveUv.y) * sin(weaveUv.x - weaveUv.y);
            float pattern = smoothstep(-0.2, 0.2, diag);
            vec3 fiber = mix(vec3(0.03, 0.035, 0.045), vec3(0.12, 0.13, 0.16), pattern);
            col = fiber * (0.35 + diff * 0.8) + vec3(0.85, 0.92, 1.0) * spec * 1.15 + vec3(0.0, 0.85, 1.0) * fresnel * 0.28;
          } else if (uMode == 1) {
            // 1: Holographic Iridescent Thin-Film
            float shift = dot(N, V) * 1.6 + vWorldPos.y * 0.35 + uTime * 0.25;
            vec3 iri = rainbow(shift);
            float scan = smoothstep(0.4, 0.9, sin(vWorldPos.y * 28.0 - uTime * 4.0) * 0.5 + 0.5);
            col = mix(vec3(0.05, 0.08, 0.14), iri, 0.45 + fresnel * 0.65);
            col += iri * spec * 1.1 + vec3(0.2, 0.95, 1.0) * scan * 0.12;
          } else if (uMode == 2) {
            // 2: Anodized Titanium / Crimson-Cobalt
            vec3 base = mix(vec3(0.08, 0.12, 0.32), vec3(0.62, 0.08, 0.28), N.y * 0.5 + 0.5);
            float brushed = sin(vUv.x * 220.0) * 0.04;
            col = (base + brushed) * (0.3 + diff * 0.9) + vec3(1.0, 0.82, 0.9) * spec * 1.25 + vec3(0.95, 0.25, 0.55) * fresnel * 0.6;
          } else {
            // 3: Wireframe Laser Grid
            vec2 gridUv = abs(fract(vUv * 26.0 - 0.5) - 0.5) / fwidth(vUv * 26.0);
            float line = 1.0 - min(min(gridUv.x, gridUv.y), 1.0);
            float pulse = sin(vWorldPos.y * 5.0 - uTime * 3.5) * 0.5 + 0.5;
            vec3 laserCol = mix(vec3(0.0, 0.95, 1.0), vec3(1.0, 0.18, 0.45), pulse);
            col = vec3(0.02, 0.03, 0.06) + laserCol * line * 1.35 + laserCol * fresnel * 0.7;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.heroMesh = new THREE.Mesh(this.createGeometry('speedform'), this.shaderMat);
    this.heroMesh.position.y = 0.2;
    this.group.add(this.heroMesh);

    ctx.scene.add(this.group);

    // Mount Garage HUD
    ctx.hudContainer.innerHTML = `
      <div class="garage-hud">
        <div class="garage-panel">
          <div class="panel-tag">SHADER MATERIAL SELECTOR</div>
          <div class="garage-btn-group" id="garage-shaders">
            <button class="g-btn active" data-shader="carbon" type="button">01 // CARBON FIBER</button>
            <button class="g-btn" data-shader="holographic" type="button">02 // HOLOGRAPHIC</button>
            <button class="g-btn" data-shader="anodized" type="button">03 // ANODIZED TITANIUM</button>
            <button class="g-btn" data-shader="laser" type="button">04 // LASER GRID</button>
          </div>

          <div class="panel-tag" style="margin-top: 18px;">GEOMETRY SPECIMEN</div>
          <div class="garage-btn-group garage-shapes" id="garage-shapes">
            <button class="g-btn active" data-shape="speedform" type="button">SPEEDFORM</button>
            <button class="g-btn" data-shape="helmet" type="button">AERO CORE</button>
            <button class="g-btn" data-shape="torus" type="button">KINETIC RING</button>
          </div>
          <div class="garage-hint">MOVE CURSOR TO CONTROL DYNAMIC SHOWROOM LIGHT</div>
        </div>
      </div>
    `;

    this.bindHudEvents(ctx);
  }

  private createGeometry(shape: ShapePreset): THREE.BufferGeometry {
    switch (shape) {
      case 'helmet':
        return new THREE.IcosahedronGeometry(1.05, 5);
      case 'torus':
        return new THREE.TorusGeometry(0.88, 0.34, 48, 128);
      case 'speedform':
      default:
        return new THREE.TorusKnotGeometry(0.75, 0.26, 200, 36, 2, 3);
    }
  }

  private bindHudEvents(ctx: EngineContext): void {
    const shaderBtns = ctx.hudContainer.querySelectorAll<HTMLButtonElement>('#garage-shaders .g-btn');
    const modeMap: Record<ShaderPreset, number> = {
      carbon: 0,
      holographic: 1,
      anodized: 2,
      laser: 3,
    };

    shaderBtns.forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const shader = btn.dataset.shader as ShaderPreset;
        this.activeShader = shader;
        this.shaderMat.uniforms.uMode.value = modeMap[shader];
        shaderBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    const shapeBtns = ctx.hudContainer.querySelectorAll<HTMLButtonElement>('#garage-shapes .g-btn');
    shapeBtns.forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const shape = btn.dataset.shape as ShapePreset;
        if (shape === this.activeShape) return;
        this.activeShape = shape;
        this.heroMesh.geometry.dispose();
        this.heroMesh.geometry = this.createGeometry(shape);
        shapeBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  }

  public update(dt: number, elapsed: number, ctx: EngineContext): void {
    this.shaderMat.uniforms.uTime.value = elapsed;

    // Cursor-controlled showroom light
    const lx = ctx.pointer.x * 3.8;
    const ly = 1.4 + ctx.pointer.y * 2.2;
    this.cursorLight.position.set(lx, ly, 2.8);
    this.shaderMat.uniforms.uLightPos.value.copy(this.cursorLight.position);

    const lightColor =
      this.activeShader === 'anodized'
        ? 0xff2e63
        : this.activeShader === 'holographic'
        ? 0xa855f7
        : 0x00eaff;
    this.cursorLight.color.setHex(lightColor);
    (this.pedestalRing.material as THREE.MeshBasicMaterial).color.setHex(lightColor);

    this.heroMesh.rotation.y += dt * 0.42;
    this.heroMesh.rotation.x = Math.sin(elapsed * 0.6) * 0.15;

    ctx.camera.position.x += (ctx.pointer.x * 0.9 - ctx.camera.position.x) * Math.min(1, dt * 4);
    ctx.camera.position.y += (1.2 + ctx.pointer.y * 0.4 - ctx.camera.position.y) * Math.min(1, dt * 4);
    ctx.camera.lookAt(0, 0.15, 0);
  }

  public dispose(ctx: EngineContext): void {
    ctx.hudContainer.innerHTML = '';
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
