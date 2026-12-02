import * as THREE from 'three';
import { AppMode, EngineContext } from '../core/types';

type RealmId = 'cyberpunk' | 'witcher' | 'rdr2' | 'yakuza';
type WitcherTab = 'menu' | 'inventory' | 'signs';
type RdrTab = 'pause' | 'map' | 'player';
type YakuzaTab = 'tasks' | 'skills' | 'items';

interface RealmMeta {
  id: RealmId;
  tag: string;
  title: string;
}

const REALM_LIST: RealmMeta[] = [
  { id: 'cyberpunk', tag: '01 // 2077', title: 'NIGHT CITY' },
  { id: 'witcher', tag: '02 // KAER MORHEN', title: 'THE WITCHER 3' },
  { id: 'rdr2', tag: '03 // 1899', title: 'NEW HANOVER' },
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

  // Cyberpunk interactive state
  private cpRam = 24;
  private cpSandevistan = false;
  private cpBuffer: string[] = [];
  private cpTargetSeq = ['BD', '55', 'E9'];
  private cpMatrix = [
    ['1C', 'BD', '55', 'E9'],
    ['55', '1C', 'E9', '7A'],
    ['E9', '7A', 'BD', '55'],
    ['7A', '55', '1C', 'BD'],
  ];
  private cpLog = '> SYSTEM READY. CLICK MATRIX HEX CODES [BD -> 55 -> E9] OR UPLOAD QUICKHACK.';

  // Witcher 3 interactive state (matching screenshots)
  private w3Tab: WitcherTab = 'inventory';
  private w3SilverId = 'aerondight';
  private w3SteelId = 'toussaint-steel';
  private w3ArmorId = 'wolven-armor';
  private w3GlyphId = 'igni-glyph';
  private w3Vitality = 4680;
  private w3MaxVitality = 5480;
  private w3BonusDps = 0;
  private activeSign = 'IGNI';

  // RDR2 interactive state (matching screenshots)
  private rdrTab: RdrTab = 'map';
  private rdrSelectedLoc = 'VALENTINE';
  private rdrCash = 1599.4;
  private rdrHonor = 72; // 0 (Outlaw) .. 100 (High Honor)
  private rdrHealth = 88;
  private rdrStamina = 94;
  private deadEyeActive = false;
  private deadEyeMarks = 0;

  public init(ctx: EngineContext): void {
    ctx.scene.background = new THREE.Color(0x050608);
    ctx.scene.fog = null;
    this.activeRealm = 'witcher';
    this.w3Tab = 'inventory';
    this.render(ctx);
  }

  private render(ctx: EngineContext): void {
    ctx.audio.setRealmAmbience(this.activeRealm === 'yakuza' ? 'cyberpunk' : this.activeRealm);

    if (this.activeRealm === 'cyberpunk') {
      ctx.setPostFX({
        chromaticAberration: this.cpSandevistan ? 0.0055 : 0.0022,
        vignette: 0.35,
        filmGrain: 0.03,
        glitchIntensity: 0.08,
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

    ctx.hudContainer.innerHTML = `
      <div class="realms-2d-root theme-${this.activeRealm} ${this.deadEyeActive ? 'deadeye-on' : ''} ${this.cpSandevistan ? 'sandy-on' : ''}">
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

  private renderRealmContent(): string {
    if (this.activeRealm === 'cyberpunk') {
      return `
        <div class="cp-layout">
          <div class="cp-header">
            <div class="cp-badge">KIROSHI OPTICS v4.2 // ${this.cpSandevistan ? 'SANDEVISTAN OVERDRIVE' : 'CONNECTED'}</div>
            <div class="cp-title">NIGHT CITY</div>
            <div class="cp-sub">NETRUNNER INTERFACE · RAM: ${this.cpRam} / 24 UNITS</div>
          </div>

          <div class="cp-grid">
            <section class="cp-card">
              <div class="cp-card-tag">// BREACH PROTOCOL · QUICKHACKS</div>
              <div class="cp-hacks">
                <button class="cp-hack-btn" data-hack="SHORT CIRCUIT" data-cost="4" type="button">
                  <strong>SHORT CIRCUIT</strong>
                  <span>4 RAM · SHOCK DMG</span>
                </button>
                <button class="cp-hack-btn" data-hack="OVERHEAT" data-cost="5" type="button">
                  <strong>OVERHEAT</strong>
                  <span>5 RAM · THERMAL BURN</span>
                </button>
                <button class="cp-hack-btn" data-hack="CYBERPSYCHOSIS" data-cost="12" type="button">
                  <strong>CYBERPSYCHOSIS</strong>
                  <span>12 RAM · NEURAL HIJACK</span>
                </button>
                <button class="cp-hack-btn danger" data-hack="BLACKWALL GATEWAY" data-cost="16" type="button">
                  <strong>BLACKWALL GATEWAY</strong>
                  <span>16 RAM · ROGUE AI</span>
                </button>
              </div>
              <div class="cp-actions-row">
                <button class="cp-util-btn" id="cp-overclock" type="button">⚡ OVERCLOCK (+24 RAM)</button>
                <button class="cp-util-btn ${this.cpSandevistan ? 'active' : ''}" id="cp-sandy" type="button">
                  ${this.cpSandevistan ? '◉ SANDEVISTAN: ON' : '◎ SANDEVISTAN: OFF'}
                </button>
              </div>
              <div class="cp-terminal" id="cp-terminal">${this.cpLog}</div>
            </section>

            <section class="cp-card cp-dossier">
              <div class="cp-card-tag">// BREACH MATRIX · TARGET: [ ${this.cpTargetSeq.join(' → ')} ]</div>
              <div class="cp-matrix">
                ${this.cpMatrix
                  .flat()
                  .map((hex) => `<button class="cp-hex-btn" data-hex="${hex}" type="button">${hex}</button>`)
                  .join('')}
              </div>
              <div class="cp-buffer">BUFFER: [ ${this.cpBuffer.join(' · ') || 'EMPTY'} ]</div>
              <div class="cp-bar-label">DECK RAM — ${this.cpRam} / 24</div>
              <div class="cp-bar"><i style="width: ${Math.round((this.cpRam / 24) * 100)}%"></i></div>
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
              </div>
              <div class="w3-player-meta">
                <span>🪙 15526</span><span>⚖️ 72/160</span><span>LEVEL 30</span>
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
            </div>
            <div class="w3-player-meta">
              <span>🪙 15526</span><span>⚖️ 72/160</span><span>LEVEL 30 · 366/2000</span>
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
                    (m) => `
                  <div class="yk-member">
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
              <span>${this.ykLog}</span>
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

    if (this.rdrTab === 'pause') {
      return `
        <div class="rdr-pause-root">
          <div class="rdr-torn-sidebar">
            <div class="rdr-watch-wrap">${watchSvg}</div>
            <div class="rdr-pause-menu">
              <button class="rdr-p-btn active" data-rdrtab="map" type="button">MAP</button>
              <button class="rdr-p-btn" data-rdrtab="player" type="button">PLAYER</button>
              <button class="rdr-p-btn" id="btn-deadeye" type="button">${this.deadEyeActive ? 'DEAD EYE: ON' : 'DEAD EYE'}</button>
              <button class="rdr-p-btn" data-rdrtab="map" type="button">PROGRESS</button>
              <button class="rdr-p-btn" data-rdrtab="player" type="button">STORY</button>
            </div>
            <div class="rdr-pause-foot">NEW HANOVER · 1899</div>
          </div>
          <div class="rdr-bw-backdrop">
            <div class="rdr-bw-silhouette"></div>
            <div class="rdr-bw-quote">“We're thieves in a world that don't want us no more.”</div>
            <div class="rdr-bw-hint">SELECT <strong>MAP</strong> OR <strong>PLAYER</strong> ON THE LEFT</div>
          </div>
        </div>
      `;
    }

    return `
      <div class="rdr2-frame">
        <div class="rdr2-topbar">
          <div>
            <div class="rdr2-brand">RED DEAD REDEMPTION II</div>
            <div class="rdr2-subbrand">NEW HANOVER · THE HEARTLANDS · 1899</div>
          </div>
          <div class="rdr2-clock">
            <div><small>FRIDAY · 05:42 PM</small><strong>$${this.rdrCash.toFixed(2)}</strong></div>
            <span class="rdr2-watch-top">${watchSvg}</span>
          </div>
        </div>

        <div class="rdr2-nav">
          <button class="rdr2-nav-btn" data-rdrtab="pause" type="button">PAUSE MENU</button>
          <button class="rdr2-nav-btn ${this.rdrTab === 'map' ? 'active' : ''}" data-rdrtab="map" type="button">MAP</button>
          <button class="rdr2-nav-btn ${this.rdrTab === 'player' ? 'active' : ''}" data-rdrtab="player" type="button">PLAYER</button>
          <button class="rdr2-nav-btn ${this.deadEyeActive ? 'active' : ''}" id="btn-deadeye" type="button">
            ${this.deadEyeActive ? `✕ DEAD EYE (${this.deadEyeMarks})` : '◎ DEAD EYE'}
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
                <div class="honor-labels"><span>OUTLAW</span><strong>HONOR (${this.rdrHonor}%)</strong><span>COWBOY</span></div>
                <div class="honor-track"><i style="left: ${this.rdrHonor}%"></i></div>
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

    // Cyberpunk quickhacks + RAM
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.cp-hack-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => ctx.audio.playHover());
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const hack = btn.dataset.hack ?? 'DAEMON';
        const cost = Number(btn.dataset.cost ?? 4);
        if (this.cpRam < cost) {
          this.cpLog = `&gt; INSUFFICIENT RAM (${this.cpRam}/${cost}). CLICK OVERCLOCK!`;
          this.render(ctx);
          return;
        }
        this.cpRam -= cost;
        this.cpLog = `&gt; EXECUTED <strong>${hack}</strong> (-${cost} RAM) // TARGET NEUTRALIZED`;
        ctx.setPostFX({ glitchIntensity: 0.75, chromaticAberration: 0.009 });
        this.render(ctx);
        setTimeout(() => {
          if (this.activeRealm === 'cyberpunk') {
            ctx.setPostFX({ glitchIntensity: 0.08, chromaticAberration: this.cpSandevistan ? 0.0055 : 0.0022 });
          }
        }, 250);
      });
    });

    // Cyberpunk Breach Matrix
    ctx.hudContainer.querySelectorAll<HTMLButtonElement>('.cp-hex-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.audio.playClick();
        const hex = btn.dataset.hex ?? '';
        this.cpBuffer.push(hex);
        if (this.cpBuffer.length > 3) this.cpBuffer.shift();
        if (this.cpBuffer.join(',') === this.cpTargetSeq.join(',')) {
          this.cpRam = 24;
          this.cpBuffer = [];
          this.cpLog = '&gt; BREACH PROTOCOL SUCCESS! [+24 RAM &amp; ICE BYPASSED]';
        }
        this.render(ctx);
      });
    });

    document.getElementById('cp-overclock')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.cpRam = 24;
      this.cpLog = '&gt; OVERCLOCK ACTIVE — DECK RAM RESTORED TO 24/24.';
      this.render(ctx);
    });

    document.getElementById('cp-sandy')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.cpSandevistan = !this.cpSandevistan;
      this.cpLog = this.cpSandevistan ? '&gt; SANDEVISTAN ENGAGED — TIME DILATION ACTIVE.' : '&gt; SANDEVISTAN STANDBY.';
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
      ctx.audio.playClick();
      this.rdrHealth = 100;
      this.rdrStamina = 100;
      this.render(ctx);
    });

    document.getElementById('btn-deadeye')?.addEventListener('click', () => {
      ctx.audio.playClick();
      this.deadEyeActive = !this.deadEyeActive;
      if (!this.deadEyeActive) this.deadEyeMarks = 0;
      this.render(ctx);
    });

    const mapStage = document.getElementById('rdr-map-stage');
    mapStage?.addEventListener('click', (e) => {
      if (!this.deadEyeActive) return;
      ctx.audio.playClick();
      this.deadEyeMarks++;
      const rect = mapStage.getBoundingClientRect();
      const mark = document.createElement('span');
      mark.className = 'deadeye-mark';
      mark.textContent = '✕';
      mark.style.left = `${e.clientX - rect.left}px`;
      mark.style.top = `${e.clientY - rect.top}px`;
      mapStage.appendChild(mark);
      const deBtn = document.getElementById('btn-deadeye');
      if (deBtn) deBtn.textContent = `✕ DEAD EYE (${this.deadEyeMarks})`;
    });
  }

  public update(_dt: number, _elapsed: number, _ctx: EngineContext): void {}

  public dispose(ctx: EngineContext): void {
    ctx.audio.setRealmAmbience('none');
    ctx.hudContainer.innerHTML = '';
  }
}
