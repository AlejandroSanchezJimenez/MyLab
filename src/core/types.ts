import * as THREE from 'three';

export type ModeId = 'hub' | 'motogp' | 'garage' | 'realms';

export interface PostFXUniforms {
  chromaticAberration: number;
  vignette: number;
  filmGrain: number;
  glitchIntensity: number;
  scanlineIntensity: number;
  amberTint: number;
  bloomStrength: number;
}

export interface EngineContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  pointer: THREE.Vector2; // normalized -1..1
  pointerPressed: boolean;
  setPostFX: (fx: Partial<PostFXUniforms>) => void;
  audio: AudioController;
  hudContainer: HTMLElement;
}

export interface AudioController {
  isEnabled: boolean;
  toggle: () => Promise<boolean>;
  playHover: () => void;
  playClick: () => void;
  playTransition: () => void;
  playCrash: () => void;
  playQuickhack: (kind: 'short-circuit' | 'overheat' | 'cyberpsychosis' | 'blackwall' | 'vault-unlock' | 'sandevistan') => void;
  playGwentSfx: (kind: 'card' | 'horn' | 'weather' | 'scorch' | 'pass' | 'win' | 'lose') => void;
  playRdrSfx: (kind: 'shot' | 'drink') => void;
  playYakuzaSfx: (kind: 'hit' | 'skill' | 'hurt' | 'win') => void;
  playDrunkMusic: (active: boolean) => void;
  setMotoEngine: (active: boolean, speedNorm?: number, rpmNorm?: number) => void;
  setRealmAmbience: (realm: 'none' | 'cyberpunk' | 'witcher' | 'rdr2') => void;
  setGarageMusic: (active: boolean) => void;
  nextGarageTrack: () => string;
  getGarageTrackTitle: () => string;
}

export interface AppMode {
  readonly id: ModeId;
  readonly label: string;
  init(ctx: EngineContext): void;
  update(dt: number, elapsed: number, ctx: EngineContext): void;
  dispose(ctx: EngineContext): void;
}
