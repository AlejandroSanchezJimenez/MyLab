import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { AudioController, EngineContext, PostFXUniforms } from './types';

const PostFXShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.0018 },
    uVignette: { value: 0.35 },
    uGrain: { value: 0.04 },
    uGlitch: { value: 0.0 },
    uScanlines: { value: 0.0 },
    uAmberTint: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uGlitch;
    uniform float uScanlines;
    uniform float uAmberTint;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;

      // Optional horizontal glitch tear
      if (uGlitch > 0.001) {
        float slice = floor(uv.y * 28.0 + uTime * 14.0);
        float tear = step(0.92 - uGlitch * 0.15, rand(vec2(slice, floor(uTime * 18.0))));
        uv.x += tear * (rand(vec2(slice, uTime)) - 0.5) * uGlitch * 0.08;
      }

      // Radial chromatic aberration
      vec2 dir = uv - vec2(0.5);
      float dist = length(dir);
      vec2 offset = dir * dist * uChromatic;

      float r = texture2D(tDiffuse, uv + offset).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - offset).b;
      vec3 col = vec3(r, g, b);

      // Scanlines
      if (uScanlines > 0.001) {
        float scan = sin(uv.y * 700.0 + uTime * 8.0) * 0.5 + 0.5;
        col *= 1.0 - uScanlines * 0.22 * scan;
      }

      // Warm amber / Dead Eye film tint
      if (uAmberTint > 0.001) {
        vec3 amber = vec3(1.12, 0.88, 0.58);
        col = mix(col, col * amber, uAmberTint);
      }

      // Vignette
      float vig = smoothstep(0.95, 0.25, dist * (1.0 + uVignette));
      col *= mix(1.0, vig, clamp(uVignette * 1.4, 0.0, 1.0));

      // Film grain
      float grain = (rand(uv + fract(uTime)) - 0.5) * uGrain;
      col += grain;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class Engine {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly pointer = new THREE.Vector2(0, 0);
  public pointerPressed = false;

  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private postFXPass: ShaderPass;
  private clock = new THREE.Clock();

  private targetFX: PostFXUniforms = {
    chromaticAberration: 0.0018,
    vignette: 0.35,
    filmGrain: 0.035,
    glitchIntensity: 0.0,
    scanlineIntensity: 0.0,
    amberTint: 0.0,
    bloomStrength: 0.55,
  };

  private currentFX: PostFXUniforms = { ...this.targetFX };

  public readonly context: EngineContext;

  constructor(canvas: HTMLCanvasElement, audio: AudioController, hudContainer: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04060a);

    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      200
    );
    this.camera.position.set(0, 1.2, 6);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.55,
      0.45,
      0.82
    );
    this.composer.addPass(this.bloomPass);

    this.postFXPass = new ShaderPass(PostFXShader);
    this.composer.addPass(this.postFXPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    this.context = {
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      pointer: this.pointer,
      pointerPressed: false,
      setPostFX: (fx) => this.setPostFX(fx),
      audio,
      hudContainer,
    };

    this.bindEvents();
  }

  public setPostFX(fx: Partial<PostFXUniforms>): void {
    Object.assign(this.targetFX, fx);
  }

  public resetPostFX(): void {
    this.setPostFX({
      chromaticAberration: 0.0018,
      vignette: 0.35,
      filmGrain: 0.035,
      glitchIntensity: 0.0,
      scanlineIntensity: 0.0,
      amberTint: 0.0,
      bloomStrength: 0.55,
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });
    window.addEventListener('pointerdown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, select, input, option, a, .moto-panel, .garage-panel, .realms-switcher, .hud-topbar')) {
        return;
      }
      this.pointerPressed = true;
      this.context.pointerPressed = true;
    });
    window.addEventListener('pointerup', () => {
      this.pointerPressed = false;
      this.context.pointerPressed = false;
    });
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  };

  public tick(onUpdate: (dt: number, elapsed: number) => void): void {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Smoothly lerp PostFX uniforms
    const lerpSpeed = Math.min(1, dt * 6);
    this.currentFX.chromaticAberration += (this.targetFX.chromaticAberration - this.currentFX.chromaticAberration) * lerpSpeed;
    this.currentFX.vignette += (this.targetFX.vignette - this.currentFX.vignette) * lerpSpeed;
    this.currentFX.filmGrain += (this.targetFX.filmGrain - this.currentFX.filmGrain) * lerpSpeed;
    this.currentFX.glitchIntensity += (this.targetFX.glitchIntensity - this.currentFX.glitchIntensity) * lerpSpeed;
    this.currentFX.scanlineIntensity += (this.targetFX.scanlineIntensity - this.currentFX.scanlineIntensity) * lerpSpeed;
    this.currentFX.amberTint += (this.targetFX.amberTint - this.currentFX.amberTint) * lerpSpeed;
    this.currentFX.bloomStrength += (this.targetFX.bloomStrength - this.currentFX.bloomStrength) * lerpSpeed;

    this.bloomPass.strength = this.currentFX.bloomStrength;
    this.postFXPass.uniforms.uTime.value = elapsed;
    this.postFXPass.uniforms.uChromatic.value = this.currentFX.chromaticAberration;
    this.postFXPass.uniforms.uVignette.value = this.currentFX.vignette;
    this.postFXPass.uniforms.uGrain.value = this.currentFX.filmGrain;
    this.postFXPass.uniforms.uGlitch.value = this.currentFX.glitchIntensity;
    this.postFXPass.uniforms.uScanlines.value = this.currentFX.scanlineIntensity;
    this.postFXPass.uniforms.uAmberTint.value = this.currentFX.amberTint;

    onUpdate(dt, elapsed);
    this.composer.render();
  }
}
