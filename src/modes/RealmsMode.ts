import * as THREE from 'three';
import { AppMode, EngineContext } from '../core/types';
import { SIMPLEX_NOISE_GLSL } from '../shaders/noise.glsl';

type RealmId = 'cyberpunk' | 'witcher' | 'rdr2';

export class RealmsMode implements AppMode {
  public readonly id = 'realms' as const;
  public readonly label = 'TRIBUTE // REALMS';

  private group = new THREE.Group();
  private monolithMat!: THREE.ShaderMaterial;
  private sigilRing!: THREE.Mesh;
  private particles!: THREE.Points;
  private particleSpeeds!: Float32Array;
  private keyLight!: THREE.PointLight;
  private fillLight!: THREE.PointLight;

  private activeRealm: RealmId = 'cyberpunk';

  public init(ctx: EngineContext): void {
    ctx.camera.fov = 52;
    ctx.camera.updateProjectionMatrix();
    ctx.camera.position.set(0, 1.0, 5.4);

    // Lights
    const ambient = new THREE.AmbientLight(0x1a1a24, 1.2);
    this.keyLight = new THREE.PointLight(0xff0055, 16, 16);
    this.keyLight.position.set(2.5, 2.2, 2.5);
    this.fillLight = new THREE.PointLight(0x00eaff, 14, 16);
    this.fillLight.position.set(-2.5, -0.5, 2.0);
    this.group.add(ambient, this.keyLight, this.fillLight);

    // Central Realm Artifact (Shader-driven)
    const geo = new THREE.OctahedronGeometry(1.35, 5);
    this.monolithMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRealm: { value: 0 }, // 0: cyberpunk, 1: witcher, 2: rdr2
      },
      vertexShader: /* glsl */ `
        ${SIMPLEX_NOISE_GLSL}
        uniform float uTime;
        uniform int uRealm;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vNoise;

        void main() {
          vec3 p = position;
          float freq = uRealm == 0 ? 3.2 : (uRealm == 1 ? 1.8 : 1.1);
          float amp = uRealm == 0 ? 0.18 : (uRealm == 1 ? 0.24 : 0.12);
          float n = fbm(p * freq + vec3(0.0, uTime * 0.35, uTime * 0.2));
          vNoise = n;
          vec3 displaced = p + normal * (n * amp);
          vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform int uRealm;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vNoise;

        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 2.8);

          vec3 col = vec3(0.0);
          if (uRealm == 0) {
            // Night City / Blackwall
            float grid = step(0.86, fract(vWorldPos.y * 7.0 - uTime * 2.5));
            vec3 red = vec3(1.0, 0.08, 0.28);
            vec3 cyan = vec3(0.0, 0.94, 1.0);
            col = mix(vec3(0.03, 0.02, 0.06), red, fresnel * 0.9 + grid * 0.5);
            col += cyan * max(0.0, vNoise) * 0.55;
          } else if (uRealm == 1) {
            // Kaer Morhen / Igni & Quen
            vec3 ember = vec3(1.0, 0.38, 0.05);
            vec3 frost = vec3(0.25, 0.65, 1.0);
            float heat = smoothstep(-0.1, 0.45, vNoise);
            col = mix(vec3(0.05, 0.06, 0.09), frost, fresnel * 0.7);
            col += ember * heat * 1.15;
          } else {
            // New Hanover / Dead Eye Sunset
            vec3 gold = vec3(0.98, 0.62, 0.22);
            vec3 crimson = vec3(0.75, 0.18, 0.08);
            col = mix(vec3(0.08, 0.04, 0.02), gold, fresnel * 0.85);
            col += crimson * smoothstep(0.0, 0.5, vNoise) * 0.6;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const monolith = new THREE.Mesh(geo, this.monolithMat);
    monolith.position.y = 0.2;
    this.group.add(monolith);

    // Runic / Tactical Sigil Ring
    const ringGeo = new THREE.TorusGeometry(2.15, 0.015, 12, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff0055,
      transparent: true,
      opacity: 0.75,
    });
    this.sigilRing = new THREE.Mesh(ringGeo, ringMat);
    this.sigilRing.position.y = 0.2;
    this.group.add(this.sigilRing);

    // Atmospheric Particles (Rain / Embers / Dust Motes)
    const count = 1800;
    const pos = new Float32Array(count * 3);
    this.particleSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      this.particleSpeeds[i] = 0.5 + Math.random() * 1.2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xff2e63,
      size: 0.04,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.group.add(this.particles);

    ctx.scene.add(this.group);

    // Mount Realms HUD
    ctx.hudContainer.innerHTML = `
      <div class="realms-hud">
        <div class="realms-switcher" id="realms-switcher">
          <button class="realm-btn active" data-realm="cyberpunk" type="button">
            <span class="r-tag">REALM 01</span>
            <strong>NIGHT CITY</strong>
            <small>Cyberpunk 2077 // Blackwall</small>
          </button>
          <button class="realm-btn" data-realm="witcher" type="button">
            <span class="r-tag">REALM 02</span>
            <strong>KAER MORHEN</strong>
            <small>The Witcher 3 // Sign of Igni</small>
          </button>
          <button class="realm-btn" data-realm="rdr2" type="button">
            <span class="r-tag">REALM 03</span>
            <strong>NEW HANOVER</strong>
            <small>RDR2 // Dead Eye 35mm</small>
          </button>
        </div>

        <div class="realm-quote" id="realm-quote">
          "WAKE THE F*** UP, SAMURAI. WE HAVE A CITY TO BURN."
        </div>
      </div>
    `;

    this.applyRealm('cyberpunk', ctx);

    const btns = ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.realm-btn');
    btns.forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const realm = btn.dataset.realm as RealmId;
        btns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.applyRealm(realm, ctx);
      });
    });
  }

  private applyRealm(realm: RealmId, ctx: EngineContext): void {
    this.activeRealm = realm;
    ctx.audio.setRealmAmbience(realm);
    const quoteEl = document.getElementById('realm-quote');
    const pMat = this.particles.material as THREE.PointsMaterial;
    const rMat = this.sigilRing.material as THREE.MeshBasicMaterial;

    if (realm === 'cyberpunk') {
      this.monolithMat.uniforms.uRealm.value = 0;
      ctx.scene.background = new THREE.Color(0x06030c);
      ctx.scene.fog = new THREE.FogExp2(0x06030c, 0.055);
      this.keyLight.color.setHex(0xff0055);
      this.fillLight.color.setHex(0x00eaff);
      pMat.color.setHex(0x00eaff);
      rMat.color.setHex(0xff0055);
      ctx.setPostFX({
        chromaticAberration: 0.0055,
        vignette: 0.48,
        filmGrain: 0.045,
        glitchIntensity: 0.65,
        scanlineIntensity: 0.75,
        amberTint: 0.0,
        bloomStrength: 0.9,
      });
      if (quoteEl) quoteEl.textContent = 'NIGHT CITY // BLACKWALL BREACH DETECTED — NEON & GLITCH';
    } else if (realm === 'witcher') {
      this.monolithMat.uniforms.uRealm.value = 1;
      ctx.scene.background = new THREE.Color(0x05080f);
      ctx.scene.fog = new THREE.FogExp2(0x05080f, 0.05);
      this.keyLight.color.setHex(0xff6a00);
      this.fillLight.color.setHex(0x3b82f6);
      pMat.color.setHex(0xff7b24);
      rMat.color.setHex(0xff7b24);
      ctx.setPostFX({
        chromaticAberration: 0.0018,
        vignette: 0.52,
        filmGrain: 0.035,
        glitchIntensity: 0.0,
        scanlineIntensity: 0.0,
        amberTint: 0.15,
        bloomStrength: 0.85,
      });
      if (quoteEl) quoteEl.textContent = 'KAER MORHEN // MEDALLION HUMMING — PLACE OF POWER';
    } else {
      this.monolithMat.uniforms.uRealm.value = 2;
      ctx.scene.background = new THREE.Color(0x120904);
      ctx.scene.fog = new THREE.FogExp2(0x120904, 0.055);
      this.keyLight.color.setHex(0xff9e3b);
      this.fillLight.color.setHex(0xa83214);
      pMat.color.setHex(0xffc978);
      rMat.color.setHex(0xff9e3b);
      ctx.setPostFX({
        chromaticAberration: 0.0012,
        vignette: 0.75,
        filmGrain: 0.085,
        glitchIntensity: 0.0,
        scanlineIntensity: 0.0,
        amberTint: 0.68,
        bloomStrength: 0.55,
      });
      if (quoteEl) quoteEl.textContent = 'NEW HANOVER // DEAD EYE TARGETING — 35MM FILM GRAIN';
    }
  }

  public update(dt: number, elapsed: number, ctx: EngineContext): void {
    this.monolithMat.uniforms.uTime.value = elapsed;
    this.sigilRing.rotation.z += dt * 0.35;
    this.sigilRing.rotation.x = Math.sin(elapsed * 0.5) * 0.45 + 0.5;

    // Animate particles according to realm physics
    const posAttr = this.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < this.particleSpeeds.length; i++) {
      const idx = i * 3;
      const spd = this.particleSpeeds[i];
      if (this.activeRealm === 'cyberpunk') {
        // Digital neon rain falling down
        arr[idx + 1] -= dt * 3.8 * spd;
        if (arr[idx + 1] < -4.5) arr[idx + 1] = 4.5;
      } else if (this.activeRealm === 'witcher') {
        // Igni fire embers rising up with swirl
        arr[idx + 1] += dt * 1.4 * spd;
        arr[idx] += Math.sin(elapsed * 2 + i) * dt * 0.4;
        if (arr[idx + 1] > 4.5) arr[idx + 1] = -4.5;
      } else {
        // RDR2 slow drifting sunset dust motes
        arr[idx] += dt * 0.35 * spd;
        arr[idx + 1] += Math.sin(elapsed + i) * dt * 0.15;
        if (arr[idx] > 7) arr[idx] = -7;
      }
    }
    posAttr.needsUpdate = true;

    ctx.camera.position.x += (ctx.pointer.x * 0.85 - ctx.camera.position.x) * Math.min(1, dt * 3.5);
    ctx.camera.position.y += (0.9 + ctx.pointer.y * 0.45 - ctx.camera.position.y) * Math.min(1, dt * 3.5);
    ctx.camera.lookAt(0, 0.2, 0);
  }

  public dispose(ctx: EngineContext): void {
    ctx.audio.setRealmAmbience('none');
    ctx.hudContainer.innerHTML = '';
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
