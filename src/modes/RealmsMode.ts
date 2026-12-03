import * as THREE from 'three';
import { AppMode, EngineContext } from '../core/types';
import { BreachState, createBreachPuzzle, stepBreachPuzzle } from './CyberpunkBreach';
import {
  createGwentMatch,
  getCardEffectivePower,
  getRowTotal,
  getSideTotal,
  GwentRowType,
  GwentState,
  playerPassRound,
  playPlayerCard,
  resolvePendingDecoy,
  resolvePendingHorn,
  resolvePendingMedic,
  stepAiTurn,
} from './WitcherGwent';

import {
  createRandomYakuzaEncounter,
  executeEnemyTurn,
  executePartyAction,
  MEMBER_SKILLS,
  YakuzaBattleState,
} from './YakuzaBattle';

type RealmId = 'cyberpunk' | 'witcher' | 'rdr2' | 'yakuza';
type WitcherTab = 'menu' | 'inventory' | 'signs' | 'gwent';
type RdrTab = 'pause' | 'map' | 'player';
type YakuzaTab = 'tasks' | 'skills' | 'items' | 'battle';

interface RealmMeta {
  id: RealmId;
  tag: string;
  title: string;
}

const REALM_LIST: RealmMeta[] = [
  { id: 'cyberpunk', tag: '01 // NIGHT CITY', title: 'CYBERPUNK 2077' },
  { id: 'witcher', tag: '02 // KAER MORHEN', title: 'THE WITCHER 3' },
  { id: 'rdr2', tag: '03 // SAINT DENNIS', title: 'RDR 2' },
  { id: 'yakuza', tag: '04 // YOKOHAMA', title: 'LIKE A DRAGON' },
];

interface WitcherItem {
  id: string;
  name: string;
  slot: 'silver' | 'steel' | 'armor' | 'potion' | 'glyph';
  rarity: 'relic' | 'master' | 'magic';
  icon: string;
  statLabel: string;
  silverDps?: number;
  steelDps?: number;
  armor?: number;
  signPct?: number;
  heal?: number;
}

const WITCHER_ITEMS: WitcherItem[] = [
  { id: 'aerondight', name: 'AERONDIGHT', slot: 'silver', rarity: 'relic', icon: '⚔️', statLabel: '955 DPS', silverDps: 955 },
  { id: 'gesheft', name: 'GESHEFT SILVER', slot: 'silver', rarity: 'master', icon: '🗡️', statLabel: '840 DPS', silverDps: 840 },
  { id: 'toussaint-steel', name: 'TOUSSAINT STEEL', slot: 'steel', rarity: 'relic', icon: '⚔️', statLabel: '730 DPS', steelDps: 730 },
  { id: 'viper-steel', name: 'VIPER VENOMOUS', slot: 'steel', rarity: 'magic', icon: '🗡️', statLabel: '645 DPS', steelDps: 645 },
  { id: 'wolven-armor', name: 'GM WOLVEN ARMOR', slot: 'armor', rarity: 'master', icon: '🛡️', statLabel: '298 ARM', armor: 298 },
  { id: 'manticore-armor', name: 'MANTICORE JACKET', slot: 'armor', rarity: 'relic', icon: '🧥', statLabel: '260 ARM', armor: 260, signPct: 20 },
  { id: 'igni-glyph', name: 'GREATER IGNI GLYPH', slot: 'glyph', rarity: 'magic', icon: '🔥', statLabel: '+50% SIGN', signPct: 50 },
  { id: 'quen-glyph', name: 'GREATER QUEN GLYPH', slot: 'glyph', rarity: 'magic', icon: '🟡', statLabel: '+35% SIGN', signPct: 35, armor: 40 },
  { id: 'swallow', name: 'SWALLOW POTION', slot: 'potion', rarity: 'magic', icon: '🧪', statLabel: '+800 VIT', heal: 800 },
  { id: 'thunderbolt', name: 'THUNDERBOLT', slot: 'potion', rarity: 'master', icon: '⚡', statLabel: '+120 DPS', silverDps: 120, steelDps: 120 },
];

const RDR_BEST_KEY = 'asanjim_rdr2_deadeye_best';
const GWENT_WINS_KEY = 'asanjim_witcher_gwent_wins';
const YAKUZA_WINS_KEY = 'asanjim_yakuza_wins';

function loadLocalInt(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveLocalInt(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
}

export class RealmsMode implements AppMode {
  public readonly id = 'realms' as const;
  public readonly label = 'TRIBUTE // REALMS';

  private activeRealm: RealmId = 'witcher';
  private dockOffset = 0; // Circular carousel start index (max 3 visible)

  // Yakuza: Like a Dragon interactive state
  private ykTab: YakuzaTab = 'tasks';
  private ykYen = 13075;
  private ykLog = 'Chapter 4: The Dragon of Yokohama — Get a job at Sunlight Castle';
  private ykParty = [
    { name: 'ICHIBAN KASUGA', job: 'Hero', rank: 4, lv: 10, hp: 52, maxHp: 180, mp: 68, maxMp: 90, badge: '⚔️' },
    { name: 'YU NANBA', job: 'Homeless Guy', rank: 5, lv: 10, hp: 154, maxHp: 160, mp: 126, maxMp: 140, badge: '🔥' },
    { name: 'KOICHI ADACHI', job: 'Detective', rank: 5, lv: 11, hp: 232, maxHp: 240, mp: 100, maxMp: 110, badge: '⛓️' },
  ];
  private ykBattle: YakuzaBattleState = createRandomYakuzaEncounter(this.ykParty);
  private ykEnemyTimer = 0;
  private ykBattleWins = loadLocalInt(YAKUZA_WINS_KEY);

  // Cyberpunk interactive state
  private cpRam = 24;
  private cpEddies = 4200;
  private cpDoorUnlocked = false;
  private cpSandevistan = false;
  private cpSandyDrainTimer = 0;
  private cpRamRegenTimer = 0;
  private cpFreeHacksTimer = 0;
  private cpActiveFx: 'short-circuit' | 'overheat' | 'cyberpsychosis' | 'blackwall' | 'vault-unlock' | null = null;
  private cpFxTimer = 0;
  private cpBreach: BreachState = createBreachPuzzle();
  private cpLog = '> SYSTEM READY. SELECT ROW 1 HEX CODE TO START BREACH OR UPLOAD QUICKHACK.';

  // Witcher 3 interactive state (matching screenshots)
  private w3Tab: WitcherTab = 'inventory';
  private w3SilverId = 'aerondight';
  private w3SteelId = 'toussaint-steel';
  private w3ArmorId = 'wolven-armor';
  private w3GlyphId = 'igni-glyph';
  private w3Vitality = 4680;
  private w3MaxVitality = 5480;
  private w3BonusDps = 0;
  private w3Crowns = 15526;
  private w3GwentWins = loadLocalInt(GWENT_WINS_KEY);
  private w3Gwent: GwentState = createGwentMatch(100);
  private gwentAiTimer = 0;
  private activeSign = 'IGNI';

  // RDR2 interactive state (matching screenshots)
  private rdrTab: RdrTab = 'map';
  private rdrSelectedLoc = 'VALENTINE';
  private rdrCash = 1599.4;
  private rdrHonor = 72; // 0 (Outlaw) .. 100 (High Honor)
  private rdrHealth = 88;
  private rdrStamina = 94;
  private deadEyeActive = false;
  private deadEyeTimer = 0;
  private deadEyeMarks = 0;
  private deadEyeKills = 0;
  private deadEyeScore = 0;
  private deadEyeBest = loadLocalInt(RDR_BEST_KEY);
  private deadEyeNewRecord = false;
  private rdrDrunkTimer = 0;
  private rdrSpawnTimer = 0;
  private rdrTargets: { id: number; x: number; y: number; ttl: number }[] = [];
  private rdrNextTargetId = 1;

  public init(ctx: EngineContext): void {
    ctx.scene.background = new THREE.Color(0x050608);
    ctx.scene.fog = null;
    this.activeRealm = 'witcher';
    this.w3Tab = 'inventory';
    this.render(ctx);
  }

  private render(ctx: EngineContext): void {
    if (this.activeRealm !== 'rdr2') {
      ctx.audio.playDrunkMusic(false);
    }
    ctx.audio.setRealmAmbience(this.activeRealm === 'yakuza' ? 'cyberpunk' : this.activeRealm);

    if (this.activeRealm === 'cyberpunk') {
      const psycho = this.cpActiveFx === 'cyberpsychosis';
      ctx.setPostFX({
        chromaticAberration: psycho ? 0.016 : this.cpSandevistan ? 0.0055 : 0.0022,
        vignette: 0.35,
        filmGrain: psycho ? 0.08 : 0.03,
        glitchIntensity: psycho ? 0.42 : 0.08,
        scanlineIntensity: 0.4,
        amberTint: 0,
        bloomStrength: 0.2,
      });
    } else if (this.activeRealm === 'witcher') {
      ctx.setPostFX({
        chromaticAberration: 0,
        vignette: 0.46,
        filmGrain: 0.025,
        glitchIntensity: 0,
        scanlineIntensity: 0,
        amberTint: 0.06,
        bloomStrength: 0.18,
      });
    } else if (this.activeRealm === 'yakuza') {
      ctx.setPostFX({
        chromaticAberration: 0.001,
        vignette: 0.38,
        filmGrain: 0.02,
        glitchIntensity: 0,
        scanlineIntensity: 0,
        amberTint: 0.08,
        bloomStrength: 0.2,
      });
    } else {
      ctx.setPostFX({
        chromaticAberration: 0,
        vignette: this.deadEyeActive ? 0.72 : 0.45,
        filmGrain: 0.06,
        glitchIntensity: 0,
        scanlineIntensity: 0,
        amberTint: this.deadEyeActive ? 0.75 : 0.25,
        bloomStrength: 0.15,
      });
    }

    // Circular 3-slot carousel window
    const visibleRealms: RealmMeta[] = [];
    for (let i = 0; i < Math.min(3, REALM_LIST.length); i++) {
      visibleRealms.push(REALM_LIST[(this.dockOffset + i) % REALM_LIST.length]);
    }
    const activeNum = REALM_LIST.findIndex((r) => r.id === this.activeRealm) + 1;

    const cpFxClass = this.cpActiveFx ? `fx-${this.cpActiveFx}` : '';
    const drunkClass = this.activeRealm === 'rdr2' && this.rdrDrunkTimer > 0 ? 'drunk-on' : '';
    ctx.hudContainer.innerHTML = `
      <div class="realms-2d-root theme-${this.activeRealm} ${this.deadEyeActive ? 'deadeye-on' : ''} ${drunkClass} ${this.cpSandevistan ? 'sandy-on' : ''} ${cpFxClass}">
        <div class="realm-stage">
          ${this.renderRealmContent()}
        </div>

        <nav class="realms-carousel">
          <button class="r-arrow" id="r-prev" type="button" aria-label="Previous realm">◀</button>
          <div class="realms-dock">
            ${visibleRealms
              .map(
                (r) => `<button class="r-tab ${this.activeRealm === r.id ? 'active' : ''}" data-realm="${r.id}" type="button">
                  <small>${r.tag}</small>
                  <strong>${r.title}</strong>
                </button>`
              )
              .join('')}
          </div>
          <button class="r-arrow" id="r-next" type="button" aria-label="Next realm">▶</button>
          <span class="r-counter">${activeNum} / ${REALM_LIST.length}</span>
        </nav>
      </div>
    `;

    this.bindEvents(ctx);
  }

  private renderCyberpunkFxOverlay(): string {
    if (this.cpActiveFx === 'short-circuit') {
      return `
        <div class="cp-fx-overlay fx-short-circuit" id="cp-fx-layer">
          <svg class="cp-lightning-svg" viewBox="0 0 800 500" preserveAspectRatio="none">
            <polyline class="bolt b1" points="0,35 95,12 135,75 245,20 310,92 410,30" />
            <polyline class="bolt b2" points="800,55 700,22 650,98 545,42 480,115 385,68" />
            <polyline class="bolt b3" points="15,465 110,415 170,475 265,398 355,468 440,410" />
            <polyline class="bolt b4" points="785,455 680,395 615,468 515,388 430,455" />
            <polyline class="bolt b2" points="8,160 58,215 18,280 65,345" />
            <polyline class="bolt b1" points="792,150 740,210 785,275 735,340" />
          </svg>
          <div class="cp-fx-banner electric">⚡ SHORT CIRCUIT</div>
        </div>
      `;
    }
    if (this.cpActiveFx === 'overheat') {
      return `
        <div class="cp-fx-overlay fx-overheat" id="cp-fx-layer">
          <div class="cp-flames">
            <span class="flame f1"></span><span class="flame f2"></span><span class="flame f3"></span>
            <span class="flame f4"></span><span class="flame f5"></span><span class="flame f6"></span>
            <span class="flame f7"></span><span class="flame f8"></span>
          </div>
          <div class="cp-embers">
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <div class="cp-fx-banner thermal">🔥 OVERHEAT // 142°C</div>
        </div>
      `;
    }
    if (this.cpActiveFx === 'cyberpsychosis') {
      return `
        <div class="cp-fx-overlay fx-cyberpsychosis" id="cp-fx-layer">
          <div class="cp-fx-banner psycho">⚠ CYBERPSYCHOSIS</div>
        </div>
      `;
    }
    if (this.cpActiveFx === 'blackwall') {
      return `
        <div class="cp-fx-overlay fx-blackwall" id="cp-fx-layer">
          <div class="cp-fx-banner blackwall">☠ BLACKWALL BREACH</div>
        </div>
      `;
    }
    if (this.cpActiveFx === 'vault-unlock') {
      return `
        <div class="cp-fx-overlay fx-vault-unlock" id="cp-fx-layer">
          <div class="cp-lock-modal">
            <svg class="cp-lock-svg" viewBox="0 0 64 64" aria-hidden="true">
              <path class="lock-shackle" d="M20 28 V18 a12 12 0 0 1 24 0 v10" />
              <rect class="lock-body" x="14" y="28" width="36" height="26" rx="4" />
              <circle class="lock-keyhole" cx="32" cy="40" r="3.5" />
              <rect class="lock-keyhole" x="30.5" y="42" width="3" height="7" rx="1.5" />
            </svg>
            <div class="cp-lock-title">ICE BYPASSED // DOOR UNLOCKED</div>
          </div>
        </div>
      `;
    }
    return '<div class="cp-fx-overlay" id="cp-fx-layer"></div>';
  }

  private renderRealmContent(): string {
    if (this.activeRealm === 'cyberpunk') {
      const b = this.cpBreach;
      const freeActive = this.cpFreeHacksTimer > 0;
      const runnerSvg = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="31" cy="9" r="4.2"/><path d="M27 14 l-9 5 -6 -3 -2 3 8 5 4 -2 -4 9 -9 2 -1 4 12 -2 5 -7 5 6 -2 10 4 1 3 -13 -6 -7 4 -6 6 4 2 -3 -8 -6z"/></svg>`;
      const sandyRunners = this.cpSandevistan
        ? `<div class="cp-sandy-orbit" aria-hidden="true">
            <span class="cp-runner r1">${runnerSvg}</span>
            <span class="cp-runner r2">${runnerSvg}</span>
            <span class="cp-runner r3">${runnerSvg}</span>
            <span class="cp-runner r4">${runnerSvg}</span>
            <span class="cp-runner r5">${runnerSvg}</span>
          </div>`
        : '';

      const matrixHtml = b.matrix
        .map((row, r) =>
          row
            .map((hex, c) => {
              const isUsed = b.used[r][c];
              const isSelectable = !b.finished && !isUsed && (b.selectMode === 'row' ? r === b.activeIndex : c === b.activeIndex);
              const inActiveBand = !b.finished && (b.selectMode === 'row' ? r === b.activeIndex : c === b.activeIndex);
              return `<button class="cp-hex-btn ${isUsed ? 'used' : ''} ${isSelectable ? 'selectable' : ''} ${inActiveBand ? 'band' : ''}" data-row="${r}" data-col="${c}" ${isSelectable ? '' : 'disabled'} type="button">${isUsed ? '··' : hex}</button>`;
            })
            .join('')
        )
        .join('');

      const daemonsHtml = b.daemons
        .map(
          (d) => `<div class="cp-daemon ${d.uploaded ? 'done' : ''}">
            <div class="cp-daemon-top">
              <strong>${d.uploaded ? '✓' : '▸'} ${d.name}</strong>
              <span>${d.rewardLabel}</span>
            </div>
            <div class="cp-daemon-seq">${d.seq
              .map((s, idx) => {
                const stateCls = d.uploaded || idx < d.progress ? 'hit' : idx === d.progress ? 'next' : '';
                return `<span class="${stateCls}">${s}</span>`;
              })
              .join('')}</div>
          </div>`
        )
        .join('');

      const bufferSlots = Array.from({ length: b.maxBuffer }, (_, idx) => {
        const val = b.buffer[idx];
        return `<span class="cp-buf-slot ${val ? 'filled' : ''}">${val ?? '__'}</span>`;
      }).join('');

      return `
        <div class="cp-layout ${this.cpActiveFx ? `fx-${this.cpActiveFx}` : ''}">
          ${sandyRunners}
          ${this.renderCyberpunkFxOverlay()}

          <div class="cp-header">
            <div class="cp-badge">KIROSHI OPTICS v4.2 // ${this.cpSandevistan ? 'SANDEVISTAN OVERDRIVE' : 'CONNECTED'} · €$ ${this.cpEddies.toLocaleString()}</div>
            <div class="cp-title">NIGHT CITY</div>
            <div class="cp-sub" id="cp-ram-sub">NETRUNNER INTERFACE · RAM: ${this.cpRam} / 24 UNITS ${freeActive ? `· [FREE HACKS ${Math.ceil(this.cpFreeHacksTimer)}s]` : ''} · VAULT: ${this.cpDoorUnlocked ? 'UNLOCKED 🔓' : 'LOCKED 🔒'}</div>
          </div>

          <div class="cp-grid">
            <section class="cp-card">
              <div class="cp-card-tag">// QUICKHACKS · CYBERDECK</div>
              <div class="cp-hacks">
                <button class="cp-hack-btn" data-hack="SHORT CIRCUIT" data-cost="4" type="button">
                  <strong>SHORT CIRCUIT</strong>
                  <span>${freeActive ? '0' : '4'} RAM · ELECTRIC ARC</span>
                </button>
                <button class="cp-hack-btn" data-hack="OVERHEAT" data-cost="5" type="button">
                  <strong>OVERHEAT</strong>
                  <span>${freeActive ? '0' : '5'} RAM · FIRE SURGE</span>
                </button>
                <button class="cp-hack-btn" data-hack="CYBERPSYCHOSIS" data-cost="12" type="button">
                  <strong>CYBERPSYCHOSIS</strong>
                  <span>${freeActive ? '0' : '12'} RAM · DOUBLE VISION</span>
                </button>
                <button class="cp-hack-btn danger" data-hack="BLACKWALL GATEWAY" data-cost="16" type="button">
                  <strong>BLACKWALL GATEWAY</strong>
                  <span>${freeActive ? '0' : '16'} RAM · ROGUE AI</span>
                </button>
              </div>
              <div class="cp-actions-row">
                <button class="cp-util-btn" id="cp-overclock" type="button">⚡ OVERCLOCK (+24 RAM)</button>
                <button class="cp-util-btn ${this.cpSandevistan ? 'active' : ''}" id="cp-sandy" type="button">
                  ${this.cpSandevistan ? '◉ SANDEVISTAN: ON (-RAM)' : '◎ SANDEVISTAN: OFF'}
                </button>
              </div>
              <div class="cp-bar-label" id="cp-ram-val">DECK RAM — ${this.cpRam} / 24</div>
              <div class="cp-bar"><i id="cp-ram-bar" style="width: ${Math.round((this.cpRam / 24) * 100)}%"></i></div>
              <div class="cp-terminal" id="cp-terminal">${this.cpLog}</div>
            </section>

            <section class="cp-card cp-dossier">
              <div class="cp-breach-head">
                <div class="cp-card-tag">// BREACH PROTOCOL · ${b.finished ? (b.success ? 'ACCESS GRANTED 🔓' : 'ICE LOCKDOWN') : `PICK ${b.selectMode.toUpperCase()} ${b.activeIndex + 1}`}</div>
                <button class="cp-mini-btn" id="cp-breach-reset" type="button">↻ NEW MATRIX</button>
              </div>
              <div class="cp-breach-wrap">
                <div class="cp-matrix-5">${matrixHtml}</div>
                <div class="cp-daemons">${daemonsHtml}</div>
              </div>
              <div class="cp-buffer-row">${bufferSlots}</div>
              ${
                b.finished
                  ? `<div class="cp-breach-result ${b.success ? 'ok' : 'fail'}">
                      ${
                        b.success
                          ? `🔓 VAULT DOOR UNLOCKED! +€$${b.eddiesEarned.toLocaleString()} · RAM RESTORED${b.freeHacksGranted ? ' · FREE QUICKHACKS 12s' : ''}`
                          : '✕ BUFFER FULL — 0 DAEMONS UPLOADED. CLICK NEW MATRIX TO RETRY.'
                      }
                    </div>`
                  : ''
              }
            </section>
          </div>
        </div>
      `;
    }

    if (this.activeRealm === 'witcher') {
      const silver = WITCHER_ITEMS.find((i) => i.id === this.w3SilverId)!;
      const steel = WITCHER_ITEMS.find((i) => i.id === this.w3SteelId)!;
      const armor = WITCHER_ITEMS.find((i) => i.id === this.w3ArmorId)!;
      const glyph = WITCHER_ITEMS.find((i) => i.id === this.w3GlyphId)!;

      const totalSilver = (silver.silverDps ?? 0) + this.w3BonusDps;
      const totalSteel = (steel.steelDps ?? 0) + this.w3BonusDps;
      const totalArmor = (armor.armor ?? 0) + (glyph.armor ?? 0);
      const totalSign = (armor.signPct ?? 0) + (glyph.signPct ?? 0);

      if (this.w3Tab === 'menu') {
        return `
          <div class="w3-mainmenu">
            <aside class="w3-sidebar">
              <div class="w3-logo-wrap">
                <div class="w3-logo-top">THE</div>
                <div class="w3-logo-main">WITCHER</div>
                <div class="w3-logo-sub">WILD HUNT · v4.04</div>
              </div>
              <div class="w3-menu-list">
                <button class="w3-menu-item active" data-w3tab="inventory" type="button">CONTINUE (INVENTORY)</button>
                <button class="w3-menu-item" data-w3tab="gwent" type="button">PLAY GWENT (WIN CROWNS)</button>
                <button class="w3-menu-item" data-w3tab="signs" type="button">SIGNS &amp; MEDITATION</button>
                <button class="w3-menu-item" id="w3-btn-meditate" type="button">MEDITATE (HEAL VITALITY)</button>
              </div>
              <div class="w3-expansions">
                <div class="w3-exp hos"><small>EXPANSION PACK</small><strong>HEARTS OF STONE</strong></div>
                <div class="w3-exp baw"><small>EXPANSION PACK</small><strong>BLOOD AND WINE</strong></div>
              </div>
            </aside>
            <div class="w3-campfire-scene">
              <div class="w3-campfire-quote">“Medallion's humming. Place of Power, gotta be.”</div>
              <div class="w3-campfire-hint">SELECT <strong>CONTINUE (INVENTORY)</strong> OR <strong>SIGNS</strong> ON THE LEFT</div>
            </div>
          </div>
        `;
      }

      if (this.w3Tab === 'gwent') {
        const g = this.w3Gwent;
        const pTotal = getSideTotal(g.player, g.weather);
        const aTotal = getSideTotal(g.ai, g.weather);

        const renderBoardRow = (side: typeof g.player, row: GwentRowType, isPlayerSide: boolean) => {
          const cards = side.rows[row];
          const rowTotal = getRowTotal(side, row, g.weather);
          const hornPickable = isPlayerSide && g.pendingAction?.type === 'horn' && !side.horns[row];
          const decoyMode = isPlayerSide && g.pendingAction?.type === 'decoy';
          const weatherOn = g.weather[row];
          const icon = row === 'melee' ? '⚔️' : row === 'ranged' ? '🏹' : '💣';
          return `
            <div class="gw-row ${weatherOn ? 'weathered' : ''} ${side.horns[row] ? 'horned' : ''} ${hornPickable ? 'pickable' : ''}" data-gw-horn-row="${hornPickable ? row : ''}">
              <div class="gw-row-head">
                <span>${icon} ${row.toUpperCase()}</span>
                ${side.horns[row] ? '<em class="gw-horn-tag">📯 ×2</em>' : ''}
                ${weatherOn ? '<em class="gw-weather-tag">❄ =1</em>' : ''}
                <strong>${rowTotal}</strong>
              </div>
              <div class="gw-row-cards">
                ${
                  cards.length === 0
                    ? `<span class="gw-empty">${hornPickable ? 'CLICK TO BLOW HORN (×2)' : '—'}</span>`
                    : cards
                        .map((c) => {
                          const eff = getCardEffectivePower(c, cards, weatherOn, side.horns[row]);
                          const buffed = eff > c.power;
                          const nerfed = eff < c.power;
                          const decoyTarget = decoyMode && !c.hero;
                          return `<button class="gw-card board ${c.hero ? 'hero' : ''} ${decoyTarget ? 'decoy-target' : ''}" data-gw-decoy="${decoyTarget ? c.uid : ''}" data-gw-name="${c.name}" data-gw-desc="${c.desc}" type="button">
                            <span class="gw-str ${buffed ? 'buff' : nerfed ? 'nerf' : ''}">${eff}</span>
                            <strong>${c.name}</strong>
                            <small>${c.tag}</small>
                          </button>`;
                        })
                        .join('')
                }
              </div>
            </div>
          `;
        };

        const medicModal =
          g.pendingAction?.type === 'medic'
            ? `<div class="gw-modal">
                <div class="gw-modal-box">
                  <div class="w3-panel-title">MEDIC // CHOOSE A CARD TO REVIVE</div>
                  <div class="gw-modal-cards">
                    ${g.pendingAction.candidates
                      .map(
                        (c) => `<button class="gw-card hand" data-gw-medic="${c.uid}" data-gw-name="${c.name}" data-gw-desc="${c.desc}" type="button">
                          <span class="gw-str">${c.power}</span>
                          <strong>${c.name}</strong>
                          <small>${c.row.toUpperCase()}</small>
                        </button>`
                      )
                      .join('')}
                  </div>
                </div>
              </div>`
            : '';

        return `
          <div class="w3-inv-root gw-root">
            <div class="w3-topbar">
              <div class="w3-tabs">
                <button class="w3-tab-btn" data-w3tab="menu" type="button">MAIN MENU</button>
                <button class="w3-tab-btn" data-w3tab="inventory" type="button">INVENTORY</button>
                <button class="w3-tab-btn" data-w3tab="signs" type="button">SIGNS &amp; ALCHEMY</button>
                <button class="w3-tab-btn active" data-w3tab="gwent" type="button">GWENT (${this.w3GwentWins}W)</button>
              </div>
              <div class="w3-player-meta">
                <span>🪙 ${this.w3Crowns}</span><span>ROUND ${g.round}</span><span>BET: ${g.bet} 🪙</span>
              </div>
            </div>

            <div class="gw-layout">
              <aside class="gw-sidebar">
                <div class="gw-leader ai">
                  <small>${g.ai.name}</small>
                  <div class="gw-score-row">
                    <strong>${aTotal}</strong>
                    <span class="gw-gems">${'💎'.repeat(g.ai.gems)}${'🖤'.repeat(2 - g.ai.gems)}</span>
                  </div>
                  <div class="gw-submeta">HAND: ${g.ai.hand.length} · ${g.ai.passed ? 'PASSED' : g.turn === 'ai' ? 'THINKING…' : 'WAIT'}</div>
                </div>

                <div class="gw-weather-box">
                  <div class="w3-panel-title">WEATHER</div>
                  <div class="gw-weather-pills">
                    <span class="${g.weather.melee ? 'on' : ''}">❄ FROST</span>
                    <span class="${g.weather.ranged ? 'on' : ''}">🌫 FOG</span>
                    <span class="${g.weather.siege ? 'on' : ''}">🌧 RAIN</span>
                  </div>
                </div>

                <div class="gw-leader player">
                  <small>${g.player.name}</small>
                  <div class="gw-score-row">
                    <strong>${pTotal}</strong>
                    <span class="gw-gems">${'💎'.repeat(g.player.gems)}${'🖤'.repeat(2 - g.player.gems)}</span>
                  </div>
                  <div class="gw-submeta">DECK: ${g.player.deck.length} · DISCARD: ${g.player.discard.length}</div>
                </div>

                <div class="gw-controls">
                  <button class="w3-meditate-btn" id="gw-pass" ${g.matchOver || g.turn !== 'player' || g.pendingAction ? 'disabled' : ''} type="button">PASS ROUND</button>
                  <div class="gw-bet-row">
                    <button class="gw-bet-btn ${g.bet === 50 ? 'active' : ''}" data-gw-bet="50" type="button">50🪙</button>
                    <button class="gw-bet-btn ${g.bet === 100 ? 'active' : ''}" data-gw-bet="100" type="button">100🪙</button>
                    <button class="gw-bet-btn ${g.bet === 200 ? 'active' : ''}" data-gw-bet="200" type="button">200🪙</button>
                  </div>
                  <button class="gw-new-btn" id="gw-new" type="button">↻ NEW MATCH</button>
                </div>
              </aside>

              <div class="gw-board-wrap">
                ${medicModal}
                <div class="gw-log">${g.log}</div>
                <div class="gw-board">
                  ${renderBoardRow(g.ai, 'siege', false)}
                  ${renderBoardRow(g.ai, 'ranged', false)}
                  ${renderBoardRow(g.ai, 'melee', false)}
                  <div class="gw-divider"></div>
                  ${renderBoardRow(g.player, 'melee', true)}
                  ${renderBoardRow(g.player, 'ranged', true)}
                  ${renderBoardRow(g.player, 'siege', true)}
                </div>

                <div class="gw-card-tip" id="gw-card-tip">HOVER OVER ANY CARD TO INSPECT ITS ABILITY</div>

                <div class="gw-hand">
                  ${g.player.hand
                    .map(
                      (c) => `<button class="gw-card hand ${c.hero ? 'hero' : ''} ${c.row === 'special' ? 'special' : ''}" data-gw-play="${c.uid}" data-gw-name="${c.name}" data-gw-desc="${c.desc}" ${g.matchOver || g.turn !== 'player' || g.pendingAction ? 'disabled' : ''} type="button">
                        <span class="gw-str">${c.row === 'special' ? '✦' : c.power}</span>
                        <strong>${c.name}</strong>
                        <small>${c.row === 'special' ? c.tag : `${c.row.toUpperCase()} · ${c.tag}`}</small>
                      </button>`
                    )
                    .join('')}
                </div>
              </div>
            </div>
          </div>
        `;
      }

      if (this.w3Tab === 'signs') {
        const signs = [
          { id: 'IGNI', desc: 'Pyrokinetic burst — melts armor and ignites foes.', color: '#f97316' },
          { id: 'QUEN', desc: 'Protective aura — absorbs incoming monster strikes.', color: '#eab308' },
          { id: 'AARD', desc: 'Telekinetic wave — staggers and knocks back enemies.', color: '#38bdf8' },
          { id: 'YRDEN', desc: 'Magical trap — slows specters and binds wraiths.', color: '#a855f7' },
          { id: 'AXII', desc: 'Mind charm — calms mounts or stuns opponents.', color: '#22c55e' },
        ];
        const curr = signs.find((s) => s.id === this.activeSign) ?? signs[0];
        return `
          <div class="w3-inv-root" style="--sign-color: ${curr.color}">
            <div class="w3-topbar">
              <div class="w3-tabs">
                <button class="w3-tab-btn" data-w3tab="menu" type="button">MAIN MENU</button>
                <button class="w3-tab-btn" data-w3tab="inventory" type="button">INVENTORY</button>
                <button class="w3-tab-btn active" data-w3tab="signs" type="button">SIGNS &amp; ALCHEMY</button>
                <button class="w3-tab-btn" data-w3tab="gwent" type="button">GWENT</button>
              </div>
              <div class="w3-player-meta">
                <span>🪙 ${this.w3Crowns}</span><span>⚖️ 72/160</span><span>LEVEL 30</span>
              </div>
            </div>
            <div class="w3-signs-stage">
              <div class="w3-panel-title">CAST SIGN // INTENSITY +${totalSign}%</div>
              <div class="w3-signs">
                ${signs
                  .map(
                    (s) => `<button class="w3-sign-btn ${s.id === this.activeSign ? 'active' : ''}" data-sign="${s.id}" style="--btn-col: ${s.color}" type="button">${s.id}</button>`
                  )
                  .join('')}
              </div>
              <div class="w3-sign-desc"><strong>${curr.id}:</strong> ${curr.desc}</div>
              <button class="w3-meditate-btn" id="w3-btn-meditate" type="button">🔥 MEDITATE (RESTORE VITALITY &amp; RESET POTIONS)</button>
            </div>
          </div>
        `;
      }

      // Default: Authentic Witcher 3 Inventory & Equipment Screen (Image 2)
      return `
        <div class="w3-inv-root">
          <div class="w3-topbar">
            <div class="w3-tabs">
              <button class="w3-tab-btn" data-w3tab="menu" type="button">MAIN MENU</button>
              <button class="w3-tab-btn active" data-w3tab="inventory" type="button">INVENTORY</button>
              <button class="w3-tab-btn" data-w3tab="signs" type="button">SIGNS &amp; ALCHEMY</button>
              <button class="w3-tab-btn" data-w3tab="gwent" type="button">GWENT</button>
            </div>
            <div class="w3-player-meta">
              <span>🪙 ${this.w3Crowns}</span><span>⚖️ 72/160</span><span>LEVEL 30 · 366/2000</span>
            </div>
          </div>

          <div class="w3-inv-grid-wrap">
            <!-- Left: Clickable Equipment & Potion Grid -->
            <div class="w3-panel">
              <div class="w3-panel-title">EQUIPMENT &amp; POTIONS (CLICK TO EQUIP / USE)</div>
              <div class="w3-item-grid">
                ${WITCHER_ITEMS.map((item) => {
                  const equipped =
                    item.id === this.w3SilverId ||
                    item.id === this.w3SteelId ||
                    item.id === this.w3ArmorId ||
                    item.id === this.w3GlyphId;
                  return `<button class="w3-item-cell rarity-${item.rarity} ${equipped ? 'equipped' : ''}" data-w3item="${item.id}" type="button">
                    <span class="w3-ic">${item.icon}</span>
                    <strong>${item.name}</strong>
                    <small>${item.statLabel}</small>
                  </button>`;
                }).join('')}
              </div>
            </div>

            <!-- Center: Equipped Gear Slots -->
            <div class="w3-panel">
              <div class="w3-panel-title">EQUIPPED GEAR</div>
              <div class="w3-equipped-slots">
                <div class="w3-slot"><small>STEEL SWORD</small><strong>${steel.icon} ${steel.name}</strong></div>
                <div class="w3-slot"><small>SILVER SWORD</small><strong>${silver.icon} ${silver.name}</strong></div>
                <div class="w3-slot"><small>CHEST ARMOR</small><strong>${armor.icon} ${armor.name}</strong></div>
                <div class="w3-slot"><small>RUNESTONE / GLYPH</small><strong>${glyph.icon} ${glyph.name}</strong></div>
              </div>
              <button class="w3-meditate-btn" id="w3-btn-meditate" type="button">🔥 MEDITATE (FULL VITALITY)</button>
            </div>

            <!-- Right: Geralt Live Stats -->
            <div class="w3-panel w3-stats-panel">
              <div class="w3-panel-title">GERALT OF RIVIA // STATS</div>
              <div class="w3-stat-line"><span>DPS — Silver Sword</span><strong>${totalSilver}</strong></div>
              <div class="w3-stat-line"><span>DPS — Steel Sword</span><strong>${totalSteel}</strong></div>
              <div class="w3-stat-line"><span>Armor</span><strong>${totalArmor}</strong></div>
              <div class="w3-stat-line"><span>Sign Intensity</span><strong>+${totalSign}%</strong></div>
              <div class="w3-stat-line"><span>Vitality</span><strong>${this.w3Vitality} / ${this.w3MaxVitality}</strong></div>
              <div class="w3-vit-bar"><i style="width: ${Math.round((this.w3Vitality / this.w3MaxVitality) * 100)}%"></i></div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeRealm === 'yakuza') {
      return `
        <div class="yk-root">
          <aside class="yk-sidebar">
            <div class="yk-title">PAUSE MENU</div>
            <div class="yk-nav">
              <button class="yk-nav-btn ${this.ykTab === 'tasks' ? 'active' : ''}" data-yktab="tasks" type="button">🧭 Tasks</button>
              <button class="yk-nav-btn ${this.ykTab === 'battle' ? 'active' : ''}" data-yktab="battle" type="button">⚔️ Battle (${this.ykBattleWins}W)</button>
              <button class="yk-nav-btn ${this.ykTab === 'skills' ? 'active' : ''}" data-yktab="skills" type="button">✦ Skills</button>
              <button class="yk-nav-btn ${this.ykTab === 'items' ? 'active' : ''}" data-yktab="items" type="button">💼 Items</button>
              <button class="yk-nav-btn" id="yk-auto-recover" type="button">➕ Auto Recovery</button>
            </div>
          </aside>

          <div class="yk-main">
            <div class="yk-top-bar">
              <div class="yk-yen">💴 ¥${this.ykYen.toLocaleString()}</div>
            </div>

            <div class="yk-body">
              <div class="yk-center-stage">
                ${
                  this.ykTab === 'tasks'
                    ? `
                  <div class="yk-card">
                    <div class="yk-card-head">MAIN STORY // YOKOHAMA</div>
                    <h3>Chapter 4: The Dragon of Yokohama</h3>
                    <p>Head to Sunlight Castle in Isezaki Ijincho and speak with Otohime Land.</p>
                    <button class="yk-action-btn" id="yk-parttime" type="button">⚡ COMPLETE PART-TIME HERO (+¥2,500)</button>
                  </div>
                `
                    : this.ykTab === 'skills'
                      ? `
                  <div class="yk-card">
                    <div class="yk-card-head">KIWAMI ESSENCE SKILLS</div>
                    <div class="yk-skill-list">
                      <button class="yk-skill-btn" data-ykskill="ESSENCE OF ORBITAL LASER" data-mp="24" type="button">
                        <strong>ESSENCE OF ORBITAL LASER</strong><span>24 MP · HEAVY SATELLITE DMG</span>
                      </button>
                      <button class="yk-skill-btn" data-ykskill="PYRO BREATH" data-mp="14" type="button">
                        <strong>PYRO BREATH</strong><span>14 MP · AREA FIRE DMG</span>
                      </button>
                      <button class="yk-skill-btn" data-ykskill="ARREST" data-mp="10" type="button">
                        <strong>ARREST</strong><span>10 MP · STUN &amp; DEBILITY</span>
                      </button>
                    </div>
                  </div>
                `
                      : this.ykTab === 'battle'
                        ? `
                  <div class="yk-card yk-battle-card">
                    <div class="yk-battle-top">
                      <div class="yk-card-head">TURN-BASED BATTLE // ${this.ykBattle.phase === 'player' ? `TURN: ${this.ykParty[this.ykBattle.turnOrderIdx]?.name}` : this.ykBattle.phase.toUpperCase()}</div>
                      <button class="yk-mini-btn" id="yk-new-battle" type="button">↻ NEW ENCOUNTER</button>
                    </div>
                    <div class="yk-enemies">
                      ${this.ykBattle.enemies
                        .map((e) => {
                          const dead = e.hp <= 0;
                          const selected = !dead && e.id === this.ykBattle.selectedEnemyId;
                          return `<button class="yk-enemy ${selected ? 'target' : ''} ${dead ? 'dead' : ''}" data-yk-enemy="${e.id}" ${dead ? 'disabled' : ''} type="button">
                            <span class="yk-e-ic">${e.icon}</span>
                            <strong>${e.name}</strong>
                            <small>${e.hp} / ${e.maxHp} HP</small>
                            <div class="yk-e-bar"><i style="width:${Math.round((e.hp / e.maxHp) * 100)}%"></i></div>
                          </button>`;
                        })
                        .join('')}
                    </div>
                    <div class="yk-battle-actions">
                      ${(MEMBER_SKILLS[this.ykBattle.turnOrderIdx] ?? MEMBER_SKILLS[0])
                        .map((sk) => {
                          const actor = this.ykParty[this.ykBattle.turnOrderIdx];
                          const disabled =
                            this.ykBattle.phase !== 'player' || !actor || actor.hp <= 0 || actor.mp < sk.mpCost;
                          return `<button class="yk-act-btn ${sk.mpCost === 0 ? 'melee' : ''}" data-yk-act="${sk.id}" ${disabled ? 'disabled' : ''} type="button">
                            <strong>${sk.mpCost === 0 ? '👊' : '✦'} ${sk.name}</strong>
                            <span>${sk.mpCost === 0 ? '0 MP' : `${sk.mpCost} MP`} · ${sk.desc}</span>
                          </button>`;
                        })
                        .join('')}
                    </div>
                  </div>
                `
                      : `
                  <div class="yk-card">
                    <div class="yk-card-head">RECOVERY ITEMS</div>
                    <div class="yk-skill-list">
                      <button class="yk-item-btn" data-hp="100" data-mp="0" data-cost="500" type="button">
                        <strong>STAMINAN X</strong><span>¥500 · +100 HP TO PARTY</span>
                      </button>
                      <button class="yk-item-btn" data-hp="0" data-mp="50" data-cost="800" type="button">
                        <strong>TAURINER ++</strong><span>¥800 · +50 MP TO PARTY</span>
                      </button>
                    </div>
                  </div>
                `
                }
              </div>

              <div class="yk-party">
                <div class="yk-party-head">Active Party</div>
                ${this.ykParty
                  .map(
                    (m, idx) => `
                  <div class="yk-member ${this.ykTab === 'battle' && this.ykBattle.phase === 'player' && this.ykBattle.turnOrderIdx === idx ? 'active-turn' : ''} ${m.hp <= 0 ? 'ko' : ''}">
                    <div class="yk-m-left">
                      <span class="yk-badge">${m.badge}</span>
                      <div>
                        <small>Rank ${m.rank} · Lv.${m.lv}</small>
                        <strong>${m.name}</strong>
                      </div>
                    </div>
                    <div class="yk-m-stats">
                      <div class="yk-hp"><span>${m.hp}</span><div class="yk-bar hp"><i style="width:${Math.round((m.hp / m.maxHp) * 100)}%"></i></div></div>
                      <div class="yk-mp"><span>${m.mp}</span><div class="yk-bar mp"><i style="width:${Math.round((m.mp / m.maxMp) * 100)}%"></i></div></div>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="yk-chapter-banner">
              <span class="yk-excl">!</span>
              <span>${this.ykTab === 'battle' ? this.ykBattle.log : this.ykLog}</span>
            </div>
          </div>
        </div>
      `;
    }

    // NEW HANOVER (RDR2 — rich distressed ink, SVG pocket watch, detailed cartographic map & honor system)
    const watchSvg = `
      <svg class="rdr2-watch-svg" viewBox="0 0 64 72" fill="none">
        <circle cx="32" cy="8" r="5" stroke="currentColor" stroke-width="2.5"/>
        <rect x="28" y="12" width="8" height="5" fill="currentColor"/>
        <circle cx="32" cy="42" r="24" fill="#140505" stroke="currentColor" stroke-width="3"/>
        <circle cx="32" cy="42" r="20" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3.2"/>
        <line x1="32" y1="42" x2="32" y2="27" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="32" y1="42" x2="43" y2="47" stroke="#dc2626" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="32" cy="52" r="5" stroke="currentColor" stroke-width="1"/>
        <circle cx="32" cy="42" r="2.2" fill="#ffffff"/>
      </svg>
    `;

    const locations: { id: string; name: string; x: number; y: number; desc: string; bounty: string }[] = [
      { id: 'VALENTINE', name: 'VALENTINE', x: 24, y: 74, desc: 'Livestock town in The Heartlands. Saloon, Gunsmith & Sheriff.', bounty: '$50 BOUNTY' },
      { id: 'HORSESHOE', name: 'HORSESHOE OVERLOOK', x: 35, y: 65, desc: 'Van der Linde Gang camp overlooking the Dakota River.', bounty: 'GANG CAMP' },
      { id: 'CUMBERLAND', name: 'CUMBERLAND FOREST', x: 50, y: 52, desc: 'Dense pine woods north of Valentine. Cornwall Kerosene nearby.', bounty: 'NO BOUNTY' },
      { id: 'GRIZZLIES', name: 'THE GRIZZLIES', x: 43, y: 20, desc: 'Snow-capped Ambarino peaks and rugged mountain trails.', bounty: 'WANTED' },
      { id: 'EMERALD', name: 'EMERALD RANCH', x: 64, y: 72, desc: 'Heartlands station & fence. Stagecoach routes cross here.', bounty: '$25 BOUNTY' },
      { id: 'ROANOKE', name: 'ROANOKE RIDGE', x: 83, y: 34, desc: 'Wild eastern ridge near Annesburg & Beaver Hollow.', bounty: '$150 BOUNTY' },
    ];
    const currLoc = locations.find((l) => l.id === this.rdrSelectedLoc) ?? locations[0];

    const outlawSvg = `<svg viewBox="0 0 48 56" aria-hidden="true"><ellipse cx="24" cy="11" rx="16" ry="3.5"/><path d="M15 11 L18 3 L30 3 L33 11 Z"/><circle cx="24" cy="18" r="5.5"/><path d="M13 40 L15 25 L33 25 L35 40 L30 40 L29 54 L25 54 L24 41 L23 54 L19 54 L18 40 Z"/><path d="M33 27 L44 23 L45 26 L34 31 Z"/></svg>`;
    const renderShootoutLayer = () =>
      this.deadEyeActive
        ? `<div class="rdr-shootout-layer" id="rdr-shootout-layer">
            ${this.rdrTargets
              .map(
                (t) => `<button class="rdr-outlaw" data-outlaw-id="${t.id}" style="left:${t.x}%;top:${t.y}%" type="button" aria-label="Shoot outlaw">
                  ${outlawSvg}
                  <span class="rdr-target-ring">✕</span>
                </button>`
              )
              .join('')}
          </div>`
        : '';

    if (this.rdrTab === 'pause') {
      return `
        <div class="rdr-pause-root">
          ${renderShootoutLayer()}
          <div class="rdr-torn-sidebar">
            <div class="rdr-watch-wrap">${watchSvg}</div>
            <div class="rdr-pause-menu">
              <button class="rdr-p-btn active" data-rdrtab="map" type="button">MAP</button>
              <button class="rdr-p-btn" data-rdrtab="player" type="button">PLAYER</button>
              <button class="rdr-p-btn ${this.deadEyeActive ? 'active' : ''}" id="btn-deadeye" type="button">${this.deadEyeActive ? `✕ DEAD EYE ${Math.ceil(this.deadEyeTimer)}s (${this.deadEyeKills} KILLS · ${this.deadEyeScore})` : 'DEAD EYE'}</button>
            </div>
            <div class="rdr-pause-foot">NEW HANOVER · 1899 · BEST DEAD EYE: <span id="rdr-best-pause">${this.deadEyeBest}</span> PTS</div>
          </div>
          <div class="rdr-bw-backdrop">
            <div class="rdr-bw-silhouette"></div>
            <div class="rdr-bw-quote">“You can't live a bad life and expect good things to happen to you.”</div>
            <div class="rdr-bw-hint">SELECT <strong>MAP</strong> OR <strong>PLAYER</strong> ON THE LEFT</div>
          </div>
        </div>
      `;
    }

    return `
      <div class="rdr2-frame">
        ${renderShootoutLayer()}
        <div class="rdr2-topbar">
          <div>
            <div class="rdr2-brand">RED DEAD REDEMPTION II</div>
            <div class="rdr2-subbrand">NEW HANOVER · THE HEARTLANDS · 1899 ${this.rdrDrunkTimer > 0 ? `<span class="rdr-drunk-badge" id="rdr-drunk-badge">🥃 DRUNK ${Math.ceil(this.rdrDrunkTimer)}s</span>` : ''}</div>
          </div>
          <div class="rdr2-clock">
            <div><small>FRIDAY · 05:42 PM · BEST: <span id="rdr-best-score">${this.deadEyeBest}</span> PTS${this.deadEyeNewRecord ? ' 🏆' : ''}</small><strong>$${this.rdrCash.toFixed(2)}</strong></div>
            <span class="rdr2-watch-top">${watchSvg}</span>
          </div>
        </div>

        <div class="rdr2-nav">
          <button class="rdr2-nav-btn" data-rdrtab="pause" type="button">PAUSE MENU</button>
          <button class="rdr2-nav-btn ${this.rdrTab === 'map' ? 'active' : ''}" data-rdrtab="map" type="button">MAP</button>
          <button class="rdr2-nav-btn ${this.rdrTab === 'player' ? 'active' : ''}" data-rdrtab="player" type="button">PLAYER</button>
          <button class="rdr2-nav-btn ${this.deadEyeActive ? 'active' : ''}" id="btn-deadeye" type="button">
            ${this.deadEyeActive ? `✕ DEAD EYE ${Math.ceil(this.deadEyeTimer)}s (${this.deadEyeKills} KILLS · ${this.deadEyeScore} PTS)` : '◎ DEAD EYE'}
          </button>
        </div>

        ${
          this.rdrTab === 'map'
            ? `
          <div class="rdr2-map-wrap" id="rdr-map-stage">
            <svg class="rdr2-map-svg" viewBox="0 0 600 260" fill="none">
              <!-- Topographic elevation contour lines -->
              <path d="M 30,45 Q 140,15 260,38 T 520,28" stroke="rgba(25,4,4,0.32)" stroke-width="1.2" />
              <path d="M 20,75 Q 170,38 320,68 T 575,55" stroke="rgba(25,4,4,0.28)" stroke-width="1.2" />
              <path d="M 40,120 Q 190,72 340,115 T 560,92" stroke="rgba(25,4,4,0.35)" stroke-width="1.5" />
              <path d="M 55,195 Q 240,155 390,208 T 555,172" stroke="rgba(25,4,4,0.35)" stroke-width="1.5" />
              <path d="M 15,235 Q 150,210 290,242 T 520,228" stroke="rgba(25,4,4,0.28)" stroke-width="1.2" />

              <!-- Railroad with crossties -->
              <path d="M 25,175 C 140,170 240,195 365,180 C 440,170 505,130 570,115" stroke="#180404" stroke-width="2.2" />
              <path d="M 25,175 C 140,170 240,195 365,180 C 440,170 505,130 570,115" stroke="#180404" stroke-width="6" stroke-dasharray="2 7" />

              <!-- Dakota & Kamassa Rivers -->
              <path d="M 95,255 C 145,190 205,168 265,145 C 325,122 360,88 415,8" stroke="#120202" stroke-width="10" stroke-linecap="round" />
              <path d="M 472,10 C 460,92 435,152 462,250" stroke="#120202" stroke-width="6.5" stroke-linecap="round" />

              <!-- Mountain ridge sketches -->
              <path d="M 205,62 L 222,38 L 238,62 M 232,62 L 250,32 L 270,62 M 264,62 L 280,42 L 294,62" stroke="#1e0404" stroke-width="2" />
              <path d="M 480,45 L 495,24 L 510,45 M 505,45 L 522,20 L 540,45" stroke="#1e0404" stroke-width="2" />

              <!-- Compass Rose -->
              <g transform="translate(555,220)" stroke="#1a0404" stroke-width="1.5">
                <circle cx="0" cy="0" r="14" fill="rgba(0,0,0,0.15)"/>
                <path d="M 0,-18 L 3,-3 L 18,0 L 3,3 L 0,18 L -3,3 L -18,0 L -3,-3 Z" fill="#1a0404"/>
              </g>

              <text x="275" y="42" fill="#210303" font-family="Georgia,serif" font-weight="900" font-size="14" letter-spacing="3">THE GRIZZLIES</text>
              <text x="235" y="142" fill="#210303" font-family="Georgia,serif" font-weight="900" font-size="12" letter-spacing="2">CUMBERLAND FOREST</text>
              <text x="468" y="72" fill="#210303" font-family="Georgia,serif" font-weight="900" font-size="12" letter-spacing="2">ROANOKE RIDGE</text>
              <text x="128" y="218" fill="#210303" font-family="Georgia,serif" font-weight="900" font-size="10" letter-spacing="2" transform="rotate(-32 128 218)">DAKOTA RIVER</text>
            </svg>
            ${locations
              .map(
                (loc) => `<button class="rdr2-pin ${loc.id === this.rdrSelectedLoc ? 'active' : ''}" data-loc="${loc.id}" style="left:${loc.x}%;top:${loc.y}%" type="button">
                  <span class="pin-dot"></span>
                  <span class="pin-label">${loc.id === this.rdrSelectedLoc ? `YOU ARE HERE · ${loc.name}` : loc.name}</span>
                </button>`
              )
              .join('')}
          </div>
          <div class="rdr2-map-footer">
            <span><strong>${currLoc.name}</strong> — ${currLoc.desc}</span>
            <span class="rdr2-bounty">[${currLoc.bounty}]</span>
          </div>
        `
            : `
          <div class="rdr2-player-grid">
            <div class="rdr2-cores">
              <div class="core-box"><span class="core-ic">♥</span><small>HEALTH CORE</small><strong>${this.rdrHealth}%</strong></div>
              <div class="core-box"><span class="core-ic">⚡</span><small>STAMINA CORE</small><strong>${this.rdrStamina}%</strong></div>
              <div class="core-box"><span class="core-ic">◎</span><small>DEAD EYE CORE</small><strong>${this.deadEyeActive ? 'ACTIVE' : 'READY'}</strong></div>

              <div class="rdr2-honor-wrap">
                <div class="honor-labels"><span>OUTLAW</span><strong id="rdr-honor-label">HONOR (${this.rdrHonor}%)</strong><span>COWBOY</span></div>
                <div class="honor-track"><i id="rdr-honor-bar" style="left: ${this.rdrHonor}%"></i></div>
              </div>
            </div>
            <div class="rdr2-bio">
              <div class="bio-row"><span>OUTLAW</span><strong>ARTHUR MORGAN</strong></div>
              <div class="bio-row"><span>CAMP</span><strong>HORSESHOE OVERLOOK</strong></div>
              <div class="bio-row"><span>HORSE</span><strong>MISSOURI FOX TROTTER (LVL 4)</strong></div>
              <div class="bio-row"><span>SIDEARM</span><strong>SCHOFIELD REVOLVER</strong></div>
              <div class="bio-row"><span>LOCATION</span><strong>${currLoc.name}</strong></div>
              <div class="rdr2-camp-actions">
                <button class="rdr2-act-btn" id="rdr-donate" type="button">💰 DONATE $20 (+HONOR)</button>
                <button class="rdr2-act-btn" id="rdr-tonics" type="button">🥃 DRINK TONIC (FULL CORES)</button>
              </div>
            </div>
          </div>
        `
        }
      </div>
    `;
  }

  private bindEvents(ctx: EngineContext): void {
    document.getElementById('r-prev')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.dockOffset = (this.dockOffset - 1 + REALM_LIST.length) % REALM_LIST.length;
      this.render(ctx);
    });

    document.getElementById('r-next')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.dockOffset = (this.dockOffset + 1) % REALM_LIST.length;
      this.render(ctx);
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.r-tab').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        this.activeRealm = btn.dataset.realm as RealmId;
        this.deadEyeActive = false;
        this.deadEyeMarks = 0;
        this.render(ctx);
      });
    });

    // Yakuza: Like a Dragon events
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-yktab]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        this.ykTab = btn.dataset.yktab as YakuzaTab;
        this.render(ctx);
      });
    });

    document.getElementById('yk-auto-recover')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.ykParty.forEach((m) => {
        m.hp = m.maxHp;
      });
      this.ykLog = 'AUTO RECOVERY COMPLETE — ALL PARTY HP RESTORED!';
      this.render(ctx);
    });

    document.getElementById('yk-parttime')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.ykYen += 2500;
      this.ykLog = 'PART-TIME HERO COMPLETED! EARNED ¥2,500';
      this.render(ctx);
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-ykskill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const mpCost = Number(btn.dataset.mp ?? 10);
        const skillName = btn.dataset.ykskill ?? 'SKILL';
        const leader = this.ykParty[0];
        if (leader.mp < mpCost) {
          this.ykLog = `NOT ENOUGH MP FOR ${skillName}!`;
        } else {
          leader.mp -= mpCost;
          this.ykLog = `ICHIBAN CASTS ${skillName}! (-${mpCost} MP)`;
        }
        this.render(ctx);
      });
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.yk-item-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const cost = Number(btn.dataset.cost ?? 500);
        const hp = Number(btn.dataset.hp ?? 0);
        const mp = Number(btn.dataset.mp ?? 0);
        if (this.ykYen < cost) {
          this.ykLog = 'NOT ENOUGH YEN!';
        } else {
          this.ykYen -= cost;
          this.ykParty.forEach((m) => {
            m.hp = Math.min(m.maxHp, m.hp + hp);
            m.mp = Math.min(m.maxMp, m.mp + mp);
          });
          this.ykLog = `USED ITEM (-¥${cost}) — PARTY RESTORED!`;
        }
        this.render(ctx);
      });
    });

    // Yakuza Battle interactions
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-yk-enemy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        ctx.audio.playClick();
        this.ykBattle.selectedEnemyId = btn.dataset.ykEnemy ?? '';
        this.render(ctx);
      });
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-yk-act]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        if (!btn.disabled) ctx.audio.playHover();
      });
      btn.addEventListener('click', () => {
        const res = executePartyAction(this.ykBattle, this.ykParty, btn.dataset.ykAct ?? '');
        if (!res) return;
        ctx.audio.playYakuzaSfx(res);
        if (this.ykBattle.phase === 'victory') {
          this.ykYen += this.ykBattle.rewardYen;
          this.ykBattleWins++;
          saveLocalInt(YAKUZA_WINS_KEY, this.ykBattleWins);
          ctx.audio.playYakuzaSfx('win');
        } else if (this.ykBattle.phase === 'enemy') {
          this.ykEnemyTimer = 0.55;
        }
        this.render(ctx);
      });
    });

    document.getElementById('yk-new-battle')?.addEventListener('click', () => {
      ctx.audio.playClick();
      if (this.ykParty.every((m) => m.hp <= 0)) {
        this.ykParty.forEach((m) => {
          m.hp = m.maxHp;
          m.mp = m.maxMp;
        });
      }
      this.ykBattle = createRandomYakuzaEncounter(this.ykParty);
      this.ykEnemyTimer = 0;
      this.render(ctx);
    });

    // Cyberpunk quickhacks + RAM
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.cp-hack-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const hack = btn.dataset.hack ?? 'DAEMON';
        const baseCost = Number(btn.dataset.cost ?? 4);
        const cost = this.cpFreeHacksTimer > 0 ? 0 : baseCost;
        if (this.cpRam < cost) {
          this.cpLog = `&gt; INSUFFICIENT RAM (${this.cpRam}/${cost}). CLICK OVERCLOCK OR BREACH!`;
          this.render(ctx);
          return;
        }
        this.cpRam -= cost;
        if (hack === 'SHORT CIRCUIT') {
          this.cpActiveFx = 'short-circuit';
          this.cpFxTimer = 1.0;
          ctx.audio.playQuickhack('short-circuit');
          this.cpLog = `&gt; <strong>SHORT CIRCUIT</strong> (-${cost} RAM) // HIGH-VOLTAGE ARC!`;
        } else if (hack === 'OVERHEAT') {
          this.cpActiveFx = 'overheat';
          this.cpFxTimer = 1.2;
          ctx.audio.playQuickhack('overheat');
          this.cpLog = `&gt; <strong>OVERHEAT</strong> (-${cost} RAM) // THERMAL SURGE!`;
        } else if (hack === 'CYBERPSYCHOSIS') {
          this.cpActiveFx = 'cyberpsychosis';
          this.cpFxTimer = 1.8;
          ctx.audio.playQuickhack('cyberpsychosis');
          this.cpLog = `&gt; <strong>CYBERPSYCHOSIS</strong> (-${cost} RAM) // OPTICS SPLIT!`;
        } else {
          this.cpActiveFx = 'blackwall';
          this.cpFxTimer = 1.5;
          ctx.audio.playQuickhack('blackwall');
          this.cpLog = `&gt; <strong>BLACKWALL GATEWAY</strong> (-${cost} RAM) // ROGUE AI BREACHED!`;
        }
        this.render(ctx);
      });
    });

    // Cyberpunk Breach Protocol 5x5
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.cp-hex-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        if (!btn.disabled) ctx.audio.playHover();
      });
      btn.addEventListener('click', () => {
        const row = Number(btn.dataset.row);
        const col = Number(btn.dataset.col);
        if (!stepBreachPuzzle(this.cpBreach, row, col)) return;
        ctx.audio.playClick();

        if (this.cpBreach.finished) {
          if (this.cpBreach.success) {
            this.cpRam = 24;
            this.cpEddies += this.cpBreach.eddiesEarned;
            if (this.cpBreach.daemons[1].uploaded) this.cpDoorUnlocked = true;
            if (this.cpBreach.freeHacksGranted) this.cpFreeHacksTimer = 12;
            this.cpActiveFx = 'vault-unlock';
            this.cpFxTimer = 2.0;
            ctx.audio.playQuickhack('vault-unlock');
            this.cpLog = `&gt; BREACH COMPLETE! VAULT UNLOCKED (+€$${this.cpBreach.eddiesEarned}, RAM 24/24).`;
          } else {
            this.cpLog = '&gt; BREACH FAILED — BUFFER EXHAUSTED. CLICK NEW MATRIX TO RETRY.';
          }
        } else {
          this.cpLog = `&gt; UPLOADED [${this.cpBreach.buffer.join(' → ')}] · NEXT: ${this.cpBreach.selectMode.toUpperCase()} ${this.cpBreach.activeIndex + 1}`;
        }
        this.render(ctx);
      });
    });

    document.getElementById('cp-breach-reset')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.cpBreach = createBreachPuzzle();
      this.cpLog = '&gt; NEW BREACH MATRIX GENERATED. PICK ANY CELL IN ROW 1.';
      this.render(ctx);
    });

    document.getElementById('cp-overclock')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.cpRam = 24;
      this.cpLog = '&gt; OVERCLOCK ACTIVE — DECK RAM RESTORED TO 24/24.';
      this.render(ctx);
    });

    document.getElementById('cp-sandy')?.addEventListener('click', () => {
      ctx.audio.playClick();
      if (!this.cpSandevistan && this.cpRam <= 0) {
        this.cpLog = '&gt; CANNOT ENGAGE SANDEVISTAN — 0 RAM! CLICK OVERCLOCK.';
        this.render(ctx);
        return;
      }
      this.cpSandevistan = !this.cpSandevistan;
      this.cpSandyDrainTimer = 0;
      if (this.cpSandevistan) ctx.audio.playQuickhack('sandevistan');
      this.cpLog = this.cpSandevistan
        ? '&gt; SANDEVISTAN ENGAGED — NEURAL ACCELERATION DRAINING RAM!'
        : '&gt; SANDEVISTAN STANDBY.';
      this.render(ctx);
    });

    // Witcher 3 tabs & items
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-w3tab]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        this.w3Tab = btn.dataset.w3tab as WitcherTab;
        this.render(ctx);
      });
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.w3-item-cell').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const item = WITCHER_ITEMS.find((i) => i.id === btn.dataset.w3item);
        if (!item) return;
        if (item.slot === 'silver') this.w3SilverId = item.id;
        else if (item.slot === 'steel') this.w3SteelId = item.id;
        else if (item.slot === 'armor') this.w3ArmorId = item.id;
        else if (item.slot === 'glyph') this.w3GlyphId = item.id;
        else if (item.slot === 'potion') {
          if (item.heal) this.w3Vitality = Math.min(this.w3MaxVitality, this.w3Vitality + item.heal);
          if (item.silverDps) this.w3BonusDps = item.silverDps;
        }
        this.render(ctx);
      });
    });

    document.getElementById('w3-btn-meditate')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.w3Vitality = this.w3MaxVitality;
      this.w3BonusDps = 0;
      this.render(ctx);
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.w3-sign-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        this.activeSign = btn.dataset.sign ?? 'IGNI';
        this.render(ctx);
      });
    });

    // Gwent card hover description
    const gwTip = document.getElementById('gw-card-tip');
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.gw-card[data-gw-desc]').forEach((cardEl) => {
      cardEl.addEventListener('mouseenter', () => {
        if (!gwTip) return;
        const name = cardEl.dataset.gwName ?? 'CARD';
        const desc = cardEl.dataset.gwDesc ?? '';
        gwTip.innerHTML = `<strong>${name}:</strong> ${desc}`;
        gwTip.classList.add('active');
      });
      cardEl.addEventListener('mouseleave', () => {
        if (!gwTip) return;
        gwTip.textContent = 'HOVER OVER ANY CARD TO INSPECT ITS ABILITY';
        gwTip.classList.remove('active');
      });
    });

    // Gwent interactions
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-gw-play]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        if (!btn.disabled) ctx.audio.playHover();
      });
      btn.addEventListener('click', () => {
        const uid = btn.dataset.gwPlay ?? '';
        const sfx = playPlayerCard(this.w3Gwent, uid);
        if (!sfx) return;
        ctx.audio.playGwentSfx(sfx);
        this.checkGwentMatchRewards(ctx);
        if (!this.w3Gwent.matchOver && this.w3Gwent.turn === 'ai') {
          this.gwentAiTimer = 0.55;
        }
        this.render(ctx);
      });
    });

    ctx.hudContainer.querySelectorAll<HTMLElement>('[data-gw-horn-row]').forEach((el) => {
      const row = el.dataset.gwHornRow as GwentRowType | '';
      if (!row) return;
      el.addEventListener('click', () => {
        if (resolvePendingHorn(this.w3Gwent, row)) {
          ctx.audio.playGwentSfx('horn');
          this.checkGwentMatchRewards(ctx);
          if (!this.w3Gwent.matchOver && this.w3Gwent.turn === 'ai') this.gwentAiTimer = 0.55;
          this.render(ctx);
        }
      });
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-gw-decoy]').forEach((btn) => {
      const uid = btn.dataset.gwDecoy ?? '';
      if (!uid) return;
      btn.addEventListener('click', () => {
        if (resolvePendingDecoy(this.w3Gwent, uid)) {
          ctx.audio.playGwentSfx('card');
          if (!this.w3Gwent.matchOver && this.w3Gwent.turn === 'ai') this.gwentAiTimer = 0.55;
          this.render(ctx);
        }
      });
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-gw-medic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.gwMedic ?? '';
        if (resolvePendingMedic(this.w3Gwent, uid)) {
          ctx.audio.playGwentSfx('card');
          if (!this.w3Gwent.matchOver && this.w3Gwent.turn === 'ai') this.gwentAiTimer = 0.55;
          this.render(ctx);
        }
      });
    });

    document.getElementById('gw-pass')?.addEventListener('click', () => {
      const sfx = playerPassRound(this.w3Gwent);
      ctx.audio.playGwentSfx(sfx);
      this.checkGwentMatchRewards(ctx);
      if (!this.w3Gwent.matchOver && this.w3Gwent.turn === 'ai') {
        this.gwentAiTimer = 0.55;
      }
      this.render(ctx);
    });

    document.getElementById('gw-new')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.w3Gwent = createGwentMatch(this.w3Gwent.bet);
      this.gwentAiTimer = 0;
      this.render(ctx);
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-gw-bet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const bet = Number(btn.dataset.gwBet ?? 100);
        this.w3Gwent = createGwentMatch(bet);
        this.gwentAiTimer = 0;
        this.render(ctx);
      });
    });

    // RDR2 tabs, map pins & Dead Eye
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-rdrtab]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        this.rdrTab = btn.dataset.rdrtab as RdrTab;
        this.render(ctx);
      });
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('[data-loc]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        ctx.audio.playClick();
        this.rdrSelectedLoc = btn.dataset.loc ?? 'VALENTINE';
        this.render(ctx);
      });
    });

    document.getElementById('rdr-donate')?.addEventListener('click', () => {
      ctx.audio.playClick();
      if (this.rdrCash >= 20) {
        this.rdrCash -= 20;
        this.rdrHonor = Math.min(100, this.rdrHonor + 8);
        this.render(ctx);
      }
    });

    document.getElementById('rdr-tonics')?.addEventListener('click', () => {
      ctx.audio.playRdrSfx('drink');
      ctx.audio.playDrunkMusic(true);
      this.rdrHealth = 100;
      this.rdrStamina = 100;
      this.rdrDrunkTimer = 10;
      this.render(ctx);
    });

    document.getElementById('btn-deadeye')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.deadEyeActive = !this.deadEyeActive;
      if (this.deadEyeActive) {
        this.deadEyeTimer = 10;
        this.deadEyeKills = 0;
        this.deadEyeScore = 0;
        this.deadEyeNewRecord = false;
        this.rdrSpawnTimer = 0;
        this.rdrTargets = [
          this.createOutlawTarget(),
          this.createOutlawTarget(),
        ];
      } else {
        this.deadEyeTimer = 0;
        this.deadEyeMarks = 0;
        this.rdrTargets = [];
      }
      this.render(ctx);
    });

    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.rdr-outlaw').forEach((btn) => {
      this.bindOutlawClick(btn, ctx);
    });

    const mapStage = document.getElementById('rdr-map-stage');
    mapStage?.addEventListener('click', (e) => {
      if (!this.deadEyeActive) return;
      ctx.audio.playRdrSfx('shot');
      this.deadEyeMarks++;
      const rect = mapStage.getBoundingClientRect();
      const mark = document.createElement('span');
      mark.className = 'deadeye-mark';
      mark.textContent = '✕';
      mark.style.left = `${e.clientX - rect.left}px`;
      mark.style.top = `${e.clientY - rect.top}px`;
      mapStage.appendChild(mark);
    });
  }

  private syncCyberpunkRamDom(): void {
    const valEl = document.getElementById('cp-ram-val');
    const barEl = document.getElementById('cp-ram-bar');
    const subEl = document.getElementById('cp-ram-sub');
    if (valEl) valEl.textContent = `DECK RAM — ${this.cpRam} / 24`;
    if (barEl) barEl.style.width = `${Math.round((this.cpRam / 24) * 100)}%`;
    if (subEl) {
      const freeTxt = this.cpFreeHacksTimer > 0 ? `· [FREE HACKS ${Math.ceil(this.cpFreeHacksTimer)}s]` : '';
      subEl.textContent = `NETRUNNER INTERFACE · RAM: ${this.cpRam} / 24 UNITS ${freeTxt} · VAULT: ${this.cpDoorUnlocked ? 'UNLOCKED 🔓' : 'LOCKED 🔒'}`;
    }
  }

  private createOutlawTarget(): { id: number; x: number; y: number; ttl: number } {
    // Spawn around the edges of the menu so they surround the UI
    const edge = Math.floor(Math.random() * 4);
    let x = 10 + Math.random() * 80;
    let y = 10 + Math.random() * 80;
    if (edge === 0) y = 4 + Math.random() * 14;
    else if (edge === 1) y = 78 + Math.random() * 14;
    else if (edge === 2) x = 3 + Math.random() * 14;
    else x = 82 + Math.random() * 14;
    return { id: this.rdrNextTargetId++, x, y, ttl: 1.35 };
  }

  private syncDeadEyeBtn(): void {
    const deBtn = document.getElementById('btn-deadeye');
    if (deBtn) {
      deBtn.textContent = `✕ DEAD EYE ${Math.ceil(this.deadEyeTimer)}s (${this.deadEyeKills} KILLS · ${this.deadEyeScore}${this.rdrTab === 'pause' ? '' : ' PTS'})`;
    }
  }

  private bindOutlawClick(btn: HTMLButtonElement, ctx: EngineContext): void {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.audio.playRdrSfx('shot');
      const id = Number(btn.dataset.outlawId);
      this.rdrTargets = this.rdrTargets.filter((t) => t.id !== id);
      this.deadEyeKills++;
      this.deadEyeScore += 100;
      this.rdrHonor = Math.max(0, this.rdrHonor - 5);

      const honorLbl = document.getElementById('rdr-honor-label');
      if (honorLbl) honorLbl.textContent = `HONOR (${this.rdrHonor}%)`;
      const honorBar = document.getElementById('rdr-honor-bar');
      if (honorBar) honorBar.style.left = `${this.rdrHonor}%`;

      // Floating "- HONOR (5%)" RDR2 notification at target position
      const layer = document.getElementById('rdr-shootout-layer');
      if (layer) {
        const toast = document.createElement('span');
        toast.className = 'rdr-honor-toast';
        toast.textContent = '🤠 - HONOR (5%)';
        toast.style.left = btn.style.left;
        toast.style.top = btn.style.top;
        layer.appendChild(toast);
        setTimeout(() => toast.remove(), 950);
      }

      if (this.deadEyeScore > this.deadEyeBest) {
        this.deadEyeBest = this.deadEyeScore;
        this.deadEyeNewRecord = true;
        saveLocalInt(RDR_BEST_KEY, this.deadEyeBest);
        const bestEl = document.getElementById('rdr-best-score');
        if (bestEl) bestEl.textContent = String(this.deadEyeBest);
        const bestPauseEl = document.getElementById('rdr-best-pause');
        if (bestPauseEl) bestPauseEl.textContent = String(this.deadEyeBest);
      }
      btn.classList.add('hit');
      setTimeout(() => btn.remove(), 180);
      this.syncDeadEyeBtn();
    });
  }

  private checkGwentMatchRewards(ctx: EngineContext): void {
    const g = this.w3Gwent;
    if (!g.matchOver || g.rewardPaid) return;
    g.rewardPaid = true;
    if (g.winner === 'player') {
      this.w3Crowns += g.bet;
      this.w3GwentWins++;
      saveLocalInt(GWENT_WINS_KEY, this.w3GwentWins);
      ctx.audio.playGwentSfx('win');
    } else if (g.winner === 'ai') {
      this.w3Crowns = Math.max(0, this.w3Crowns - g.bet);
      ctx.audio.playGwentSfx('lose');
    }
  }

  public update(dt: number, _elapsed: number, ctx: EngineContext): void {
    if (this.activeRealm === 'yakuza' && this.ykTab === 'battle') {
      if (this.ykBattle.phase === 'enemy') {
        this.ykEnemyTimer -= dt;
        if (this.ykEnemyTimer <= 0) {
          const res = executeEnemyTurn(this.ykBattle, this.ykParty);
          ctx.audio.playYakuzaSfx(res === 'defeat' ? 'hurt' : 'hurt');
          this.render(ctx);
        }
      }
      return;
    }

    if (this.activeRealm === 'rdr2') {
      if (this.rdrDrunkTimer > 0) {
        this.rdrDrunkTimer = Math.max(0, this.rdrDrunkTimer - dt);
        const badge = document.getElementById('rdr-drunk-badge');
        if (badge) badge.textContent = `🥃 DRUNK ${Math.ceil(this.rdrDrunkTimer)}s`;
        if (this.rdrDrunkTimer === 0) {
          this.render(ctx);
        }
      }

      if (this.deadEyeActive) {
        this.deadEyeTimer = Math.max(0, this.deadEyeTimer - dt);
        this.syncDeadEyeBtn();

        if (this.deadEyeTimer === 0) {
          this.deadEyeActive = false;
          this.rdrTargets = [];
          this.render(ctx);
          return;
        }

        // Expire outlaws quickly to reward fast reflexes
        const expiredIds: number[] = [];
        for (const t of this.rdrTargets) {
          t.ttl -= dt;
          if (t.ttl <= 0) expiredIds.push(t.id);
        }
        if (expiredIds.length > 0) {
          this.rdrTargets = this.rdrTargets.filter((t) => t.ttl > 0);
          for (const eid of expiredIds) {
            document.querySelector(`.rdr-outlaw[data-outlaw-id="${eid}"]`)?.remove();
          }
        }

        this.rdrSpawnTimer += dt;
        if (this.rdrSpawnTimer >= 0.72) {
          this.rdrSpawnTimer = 0;
          if (this.rdrTargets.length < 4) {
            const t = this.createOutlawTarget();
            this.rdrTargets.push(t);
            const layer = document.getElementById('rdr-shootout-layer');
            if (layer) {
              const btn = document.createElement('button');
              btn.className = 'rdr-outlaw';
              btn.dataset.outlawId = String(t.id);
              btn.style.left = `${t.x}%`;
              btn.style.top = `${t.y}%`;
              btn.type = 'button';
              btn.setAttribute('aria-label', 'Shoot outlaw');
              btn.innerHTML = `<svg viewBox="0 0 48 56" aria-hidden="true"><ellipse cx="24" cy="11" rx="16" ry="3.5"/><path d="M15 11 L18 3 L30 3 L33 11 Z"/><circle cx="24" cy="18" r="5.5"/><path d="M13 40 L15 25 L33 25 L35 40 L30 40 L29 54 L25 54 L24 41 L23 54 L19 54 L18 40 Z"/><path d="M33 27 L44 23 L45 26 L34 31 Z"/></svg><span class="rdr-target-ring">✕</span>`;
              this.bindOutlawClick(btn, ctx);
              layer.appendChild(btn);
            }
          }
        }
      }
      return;
    }

    if (this.activeRealm === 'witcher' && this.w3Tab === 'gwent') {
      if (!this.w3Gwent.matchOver && this.w3Gwent.turn === 'ai') {
        this.gwentAiTimer -= dt;
        if (this.gwentAiTimer <= 0) {
          const sfx = stepAiTurn(this.w3Gwent);
          ctx.audio.playGwentSfx(sfx);
          this.checkGwentMatchRewards(ctx);
          this.gwentAiTimer = this.w3Gwent.turn === 'ai' && !this.w3Gwent.matchOver ? 0.55 : 0;
          this.render(ctx);
        }
      }
      return;
    }

    if (this.activeRealm !== 'cyberpunk') return;

    if (this.cpFreeHacksTimer > 0) {
      this.cpFreeHacksTimer = Math.max(0, this.cpFreeHacksTimer - dt);
      if (this.cpFreeHacksTimer === 0) {
        this.syncCyberpunkRamDom();
      }
    }

    if (this.cpFxTimer > 0) {
      this.cpFxTimer -= dt;
      if (this.cpFxTimer <= 0) {
        this.cpFxTimer = 0;
        this.cpActiveFx = null;
        this.render(ctx);
      }
    }

    if (this.cpSandevistan) {
      this.cpSandyDrainTimer += dt;
      if (this.cpSandyDrainTimer >= 0.45) {
        this.cpSandyDrainTimer -= 0.45;
        this.cpRam = Math.max(0, this.cpRam - 1);
        this.syncCyberpunkRamDom();
        if (this.cpRam === 0) {
          this.cpSandevistan = false;
          this.cpLog = '&gt; SANDEVISTAN DEPLETED — RAM AT 0/24!';
          this.render(ctx);
        }
      }
    } else if (this.cpRam < 24) {
      this.cpRamRegenTimer += dt;
      if (this.cpRamRegenTimer >= 2.2) {
        this.cpRamRegenTimer -= 2.2;
        this.cpRam = Math.min(24, this.cpRam + 1);
        this.syncCyberpunkRamDom();
      }
    }
  }

  public dispose(ctx: EngineContext): void {
    this.cpSandevistan = false;
    this.cpActiveFx = null;
    this.cpFxTimer = 0;
    this.cpFreeHacksTimer = 0;
    this.deadEyeActive = false;
    this.rdrDrunkTimer = 0;
    this.rdrTargets = [];
    ctx.audio.playDrunkMusic(false);
    ctx.audio.setRealmAmbience('none');
    ctx.hudContainer.innerHTML = '';
  }
}
