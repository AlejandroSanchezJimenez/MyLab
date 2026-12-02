import './style.css';
import gsap from 'gsap';
import { Engine } from './core/Engine';
import { AudioSynth } from './core/AudioSynth';
import { AppMode, ModeId } from './core/types';
import { HubMode } from './modes/HubMode';
import { MotoGPMode } from './modes/MotoGPMode';
import { GarageMode } from './modes/GarageMode';
import { RealmsMode } from './modes/RealmsMode';

const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;
const modeHud = document.getElementById('mode-hud') as HTMLElement;
const hubOverlay = document.getElementById('hub-overlay') as HTMLElement;
const btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
const audioLabel = document.getElementById('audio-label') as HTMLElement;
const audioEq = document.getElementById('audio-eq') as HTMLElement;
const btnNextTrack = document.getElementById('btn-next-track') as HTMLButtonElement;
const trackLabel = document.getElementById('track-label') as HTMLElement;
const btnBackHub = document.getElementById('btn-back-hub') as HTMLButtonElement;
const btnHome = document.getElementById('btn-home') as HTMLElement;
const hudModeTag = document.getElementById('hud-mode-tag') as HTMLElement;
const hudFps = document.getElementById('hud-fps') as HTMLElement;

const audio = new AudioSynth();
const engine = new Engine(canvas, audio, modeHud);

// Modular Mode Registry — add new experiments here!
const modes = new Map<ModeId, AppMode>([
  ['hub', new HubMode()],
  ['motogp', new MotoGPMode()],
  ['garage', new GarageMode()],
  ['realms', new RealmsMode()],
]);

let currentMode: AppMode | null = null;

const modeLoader = document.getElementById('mode-loader') as HTMLElement;
const modeLoaderTitle = document.getElementById('mode-loader-title') as HTMLElement;
const modeLoaderBar = document.getElementById('mode-loader-bar') as HTMLElement;

let isSwitching = false;

function switchMode(id: ModeId): void {
  const next = modes.get(id);
  if (!next || currentMode?.id === id || isSwitching) return;

  isSwitching = true;
  audio.playTransition();

  const performSwitch = () => {
    if (currentMode) {
      currentMode.dispose(engine.context);
    }

    engine.resetPostFX();
    currentMode = next;
    hudModeTag.textContent = next.label;

    if (id === 'hub') {
      hubOverlay.classList.remove('hidden');
      modeHud.classList.add('hidden');
      btnBackHub.classList.add('hidden');
      gsap.fromTo(
        '.hub-hero, .mode-card',
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.55, stagger: 0.08, ease: 'power3.out' }
      );
    } else {
      hubOverlay.classList.add('hidden');
      modeHud.classList.remove('hidden');
      btnBackHub.classList.remove('hidden');
    }

    currentMode.init(engine.context);

    if (id === 'garage') {
      btnNextTrack.classList.remove('hidden');
      trackLabel.textContent = audio.getGarageTrackTitle();
    } else {
      btnNextTrack.classList.add('hidden');
    }
  };

  if (id === 'hub') {
    performSwitch();
    isSwitching = false;
    return;
  }

  // Show smooth loader so heavy 3D scenes (like Garage) never cause a raw hitch
  modeLoaderTitle.textContent = next.label;
  modeLoaderBar.style.width = '15%';
  modeLoader.classList.remove('hidden');
  gsap.fromTo(modeLoader, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out' });

  requestAnimationFrame(() => {
    setTimeout(() => {
      modeLoaderBar.style.width = '65%';
      performSwitch();
      modeLoaderBar.style.width = '100%';
      gsap.to(modeLoader, {
        opacity: 0,
        duration: 0.35,
        delay: 0.12,
        ease: 'power2.out',
        onComplete: () => {
          modeLoader.classList.add('hidden');
          isSwitching = false;
        },
      });
    }, 60);
  });
}

// Custom Cursor
const cursor = document.getElementById('custom-cursor') as HTMLElement;
const cursorCoords = document.getElementById('cursor-coords') as HTMLElement;

window.addEventListener('pointermove', (e) => {
  cursor.style.left = `${e.clientX}px`;
  cursor.style.top = `${e.clientY}px`;
  cursorCoords.textContent = `${String(Math.round(e.clientX)).padStart(4, '0')}, ${String(Math.round(e.clientY)).padStart(4, '0')}`;

  const target = e.target as HTMLElement | null;
  if (target?.closest('button, .hud-brand')) {
    cursor.classList.add('hovering');
  } else {
    cursor.classList.remove('hovering');
  }
});

// UI Bindings
btnAudio.addEventListener('click', async () => {
  const enabled = await audio.toggle();
  audioLabel.textContent = enabled ? 'AUDIO: ON' : 'AUDIO: OFF';
  audioEq.classList.toggle('active', enabled);
});

btnNextTrack.addEventListener('click', () => {
  audio.playClick();
  trackLabel.textContent = audio.nextGarageTrack();
});

btnBackHub.addEventListener('click', () => {
  audio.playClick();
  switchMode('hub');
});

btnHome.addEventListener('click', () => {
  if (currentMode?.id !== 'hub') {
    audio.playClick();
    switchMode('hub');
  }
});

document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach((card) => {
  card.addEventListener('mouseenter', () => audio.playHover());
  card.addEventListener('click', () => {
    const modeId = card.dataset.mode as ModeId;
    audio.playClick();
    switchMode(modeId);
  });
});

// Boot Sequence + Initial Hub Launch
function runBootSequence(): void {
  const bootScreen = document.getElementById('boot-screen') as HTMLElement;
  const bootBar = document.getElementById('boot-bar') as HTMLElement;
  const bootStatus = document.getElementById('boot-status') as HTMLElement;

  switchMode('hub');

  const tl = gsap.timeline({
    onComplete: () => {
      gsap.to(bootScreen, {
        opacity: 0,
        duration: 0.5,
        ease: 'power2.out',
        onComplete: () => bootScreen.classList.add('hidden'),
      });
    },
  });

  tl.to(bootBar, { width: '45%', duration: 0.35, ease: 'power2.out' })
    .call(() => {
      bootStatus.textContent = 'COMPILING GLSL SHADERS...';
    })
    .to(bootBar, { width: '85%', duration: 0.35, ease: 'power2.out' })
    .call(() => {
      bootStatus.textContent = 'SYSTEM READY // LAUNCHING APEX OS';
    })
    .to(bootBar, { width: '100%', duration: 0.25, ease: 'power2.out' });
}

// Main Render Loop
let frames = 0;
let fpsTimer = 0;

function animate(): void {
  requestAnimationFrame(animate);

  engine.tick((dt, elapsed) => {
    currentMode?.update(dt, elapsed, engine.context);

    frames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      hudFps.textContent = `${Math.round(frames / fpsTimer)} FPS`;
      frames = 0;
      fpsTimer = 0;
    }
  });
}

runBootSequence();
animate();
