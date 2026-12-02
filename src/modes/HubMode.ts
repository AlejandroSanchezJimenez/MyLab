import * as THREE from 'three';
import { AppMode, EngineContext } from '../core/types';
import { SIMPLEX_NOISE_GLSL } from '../shaders/noise.glsl';

export class HubMode implements AppMode {
  public readonly id = 'hub' as const;
  public readonly label = 'HUB // STANDBY';

  private group = new THREE.Group();
  private coreMat!: THREE.ShaderMaterial;
  private rings: THREE.Mesh[] = [];
  private particles!: THREE.Points;

  public init(ctx: EngineContext): void {
    ctx.scene.background = new THREE.Color(0x04060b);
    ctx.scene.fog = new THREE.FogExp2(0x04060b, 0.045);

    ctx.camera.fov = 52;
    ctx.camera.updateProjectionMatrix();
    ctx.camera.position.set(0, 0.8, 6.5);

    ctx.setPostFX({
      chromaticAberration: 0.002,
      vignette: 0.4,
      filmGrain: 0.035,
      glitchIntensity: 0.0,
      scanlineIntensity: 0.0,
      amberTint: 0.0,
      bloomStrength: 0.65,
    });

    ctx.audio.setMotoEngine(false);
    ctx.audio.setRealmAmbience('none');

    // 1. Procedural Kinetic Monolith Core
    const coreGeo = new THREE.IcosahedronGeometry(1.45, 5);
    this.coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: /* glsl */ `
        ${SIMPLEX_NOISE_GLSL}
        uniform float uTime;
        uniform vec2 uPointer;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vDisp;

        void main() {
          vec3 p = position;
          float n = fbm(p * 1.4 + vec3(uTime * 0.25, uTime * 0.18, uPointer.x * 0.4));
          vDisp = n;
          vec3 displaced = p + normal * (n * 0.28);
          vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vDisp;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(viewDir, normalize(vNormal)), 0.0), 3.0);

          vec3 baseCol = vec3(0.03, 0.05, 0.09);
          vec3 cyan = vec3(0.0, 0.92, 1.0);
          vec3 magenta = vec3(0.95, 0.18, 0.55);
          vec3 accent = mix(cyan, magenta, sin(vDisp * 5.0 + uTime * 0.8) * 0.5 + 0.5);

          vec3 col = mix(baseCol, accent, fresnel * 0.95 + max(0.0, vDisp) * 0.35);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
    coreMesh.position.set(1.6, 0.2, -0.5);
    this.group.add(coreMesh);

    // 2. Orbital Telemetry Rings
    this.rings = [];
    const ringConfigs = [
      { r: 2.1, tube: 0.008, color: 0x00eaff, rotX: 1.1, rotY: 0.3 },
      { r: 2.55, tube: 0.006, color: 0xff2e63, rotX: -0.7, rotY: 0.8 },
      { r: 3.1, tube: 0.005, color: 0x4a6fa5, rotX: 0.4, rotY: -0.5 },
    ];

    for (const cfg of ringConfigs) {
      const geo = new THREE.TorusGeometry(cfg.r, cfg.tube, 12, 120);
      const mat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.55,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.copy(coreMesh.position);
      ring.rotation.set(cfg.rotX, cfg.rotY, 0);
      this.rings.push(ring);
      this.group.add(ring);
    }

    // 3. Infinite Perspective Grid Floor
    const grid = new THREE.GridHelper(40, 40, 0x00eaff, 0x101828);
    grid.position.y = -2.2;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    this.group.add(grid);

    // 4. Floating Dust Particles
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 18;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x7ce8ff,
      size: 0.03,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.group.add(this.particles);

    ctx.scene.add(this.group);
  }

  public update(dt: number, elapsed: number, ctx: EngineContext): void {
    this.coreMat.uniforms.uTime.value = elapsed;
    this.coreMat.uniforms.uPointer.value.copy(ctx.pointer);

    this.rings.forEach((ring, idx) => {
      ring.rotation.z += dt * (0.18 + idx * 0.09) * (idx % 2 === 0 ? 1 : -1);
      ring.rotation.x += dt * 0.07 * (idx % 2 === 0 ? -1 : 1);
    });

    this.particles.rotation.y = elapsed * 0.03;

    // Smooth camera parallax
    const targetX = ctx.pointer.x * 0.65;
    const targetY = 0.7 + ctx.pointer.y * 0.35;
    ctx.camera.position.x += (targetX - ctx.camera.position.x) * Math.min(1, dt * 3.5);
    ctx.camera.position.y += (targetY - ctx.camera.position.y) * Math.min(1, dt * 3.5);
    ctx.camera.lookAt(0.7, 0.1, -0.5);
  }

  public dispose(ctx: EngineContext): void {
    ctx.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.group.clear();
  }
}
