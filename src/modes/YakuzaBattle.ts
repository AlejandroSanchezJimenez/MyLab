export interface YakuzaEnemy {
  id: string;
  name: string;
  icon: string;
  hp: number;
  maxHp: number;
  atk: number;
}

export interface YakuzaSkillDef {
  id: string;
  name: string;
  mpCost: number;
  power: number;
  aoe: boolean;
  desc: string;
}

export interface YakuzaPartyMember {
  name: string;
  job: string;
  rank: number;
  lv: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  badge: string;
}

export interface YakuzaBattleState {
  enemies: YakuzaEnemy[];
  selectedEnemyId: string;
  turnOrderIdx: number; // 0..2 party index
  phase: 'player' | 'enemy' | 'victory' | 'defeat';
  rewardYen: number;
  log: string;
}

const ENEMY_POOL = [
  { name: 'Street Punk', icon: '🕶️', maxHp: 95, atk: 18 },
  { name: 'Omi Enforcer', icon: '🥋', maxHp: 135, atk: 24 },
  { name: 'Trash Bag Man', icon: '🗑️', maxHp: 110, atk: 20 },
  { name: 'Hungry Hungry', icon: '🍜', maxHp: 100, atk: 19 },
  { name: 'Rogue Host', icon: '🥂', maxHp: 120, atk: 22 },
  { name: 'Yokohama Brawler', icon: '🥊', maxHp: 150, atk: 27 },
];

export const MEMBER_SKILLS: Record<number, YakuzaSkillDef[]> = {
  0: [
    { id: 'melee', name: "Hero's Bat", mpCost: 0, power: 34, aoe: false, desc: 'Melee strike (0 MP)' },
    { id: 'mega-swing', name: 'Mega Swing', mpCost: 8, power: 62, aoe: false, desc: 'Heavy bat slam' },
    { id: 'orbital-laser', name: 'Orbital Laser', mpCost: 24, power: 58, aoe: true, desc: 'Hits ALL enemies' },
  ],
  1: [
    { id: 'melee', name: 'Umbrella Jab', mpCost: 0, power: 26, aoe: false, desc: 'Melee strike (0 MP)' },
    { id: 'pigeon-raid', name: 'Pigeon Raid', mpCost: 9, power: 52, aoe: false, desc: 'Swarm single target' },
    { id: 'pyro-breath', name: 'Pyro Breath', mpCost: 14, power: 46, aoe: true, desc: 'Fire AoE ALL enemies' },
  ],
  2: [
    { id: 'melee', name: 'Baton Strike', mpCost: 0, power: 36, aoe: false, desc: 'Melee strike (0 MP)' },
    { id: 'arrest', name: 'Arrest', mpCost: 10, power: 64, aoe: false, desc: 'Heavy takedown' },
    { id: 'paralysis', name: 'Paralysis Prong', mpCost: 12, power: 48, aoe: true, desc: 'Shock ALL enemies' },
  ],
};

export function createRandomYakuzaEncounter(party: YakuzaPartyMember[]): YakuzaBattleState {
  const count = 2 + Math.floor(Math.random() * 4); // 2 to 5 enemies
  const enemies: YakuzaEnemy[] = [];
  for (let i = 0; i < count; i++) {
    const tpl = ENEMY_POOL[Math.floor(Math.random() * ENEMY_POOL.length)];
    enemies.push({
      id: `yk-e-${i + 1}-${Math.floor(Math.random() * 1000)}`,
      name: `${tpl.name} ${String.fromCharCode(65 + i)}`,
      icon: tpl.icon,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      atk: tpl.atk,
    });
  }

  const firstAlive = party.findIndex((m) => m.hp > 0);
  return {
    enemies,
    selectedEnemyId: enemies[0].id,
    turnOrderIdx: firstAlive === -1 ? 0 : firstAlive,
    phase: firstAlive === -1 ? 'defeat' : 'player',
    rewardYen: count * 1250,
    log: `A group of ${count} Yokohama thugs appeared! Select a target and act.`,
  };
}

function nextAlivePartyIndex(party: YakuzaPartyMember[], afterIdx: number): number {
  for (let i = afterIdx + 1; i < party.length; i++) {
    if (party[i].hp > 0) return i;
  }
  return -1;
}

export function executePartyAction(
  battle: YakuzaBattleState,
  party: YakuzaPartyMember[],
  skillId: string
): 'hit' | 'skill' | null {
  if (battle.phase !== 'player') return null;
  const actor = party[battle.turnOrderIdx];
  if (!actor || actor.hp <= 0) return null;

  const skills = MEMBER_SKILLS[battle.turnOrderIdx] ?? MEMBER_SKILLS[0];
  const skill = skills.find((s) => s.id === skillId);
  if (!skill) return null;

  if (actor.mp < skill.mpCost) {
    battle.log = `${actor.name} lacks MP (${actor.mp}/${skill.mpCost})! Use Melee or Items.`;
    return null;
  }

  actor.mp -= skill.mpCost;
  const aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  if (aliveEnemies.length === 0) return null;

  if (skill.aoe) {
    let totalDmg = 0;
    for (const enemy of aliveEnemies) {
      const dmg = skill.power + Math.floor(Math.random() * 12);
      enemy.hp = Math.max(0, enemy.hp - dmg);
      totalDmg += dmg;
    }
    battle.log = `${actor.name} used ${skill.name} — dealt ${totalDmg} total AoE DMG!`;
  } else {
    let target = aliveEnemies.find((e) => e.id === battle.selectedEnemyId) ?? aliveEnemies[0];
    const dmg = skill.power + Math.floor(Math.random() * 10);
    target.hp = Math.max(0, target.hp - dmg);
    battle.log = `${actor.name} hit ${target.name} with ${skill.name} for ${dmg} DMG!`;
  }

  // Re-select first living enemy if target died
  const stillAlive = battle.enemies.filter((e) => e.hp > 0);
  if (stillAlive.length === 0) {
    battle.phase = 'victory';
    battle.log = `VICTORY! All enemies defeated — earned ¥${battle.rewardYen.toLocaleString()}!`;
    return skill.mpCost > 0 ? 'skill' : 'hit';
  }
  if (!stillAlive.some((e) => e.id === battle.selectedEnemyId)) {
    battle.selectedEnemyId = stillAlive[0].id;
  }

  const nextIdx = nextAlivePartyIndex(party, battle.turnOrderIdx);
  if (nextIdx !== -1) {
    battle.turnOrderIdx = nextIdx;
  } else {
    battle.phase = 'enemy';
  }

  return skill.mpCost > 0 ? 'skill' : 'hit';
}

export function executeEnemyTurn(battle: YakuzaBattleState, party: YakuzaPartyMember[]): 'hurt' | 'defeat' {
  const aliveEnemies = battle.enemies.filter((e) => e.hp > 0);
  const summaries: string[] = [];

  for (const enemy of aliveEnemies) {
    const aliveParty = party.filter((m) => m.hp > 0);
    if (aliveParty.length === 0) break;
    const victim = aliveParty[Math.floor(Math.random() * aliveParty.length)];
    const dmg = enemy.atk + Math.floor(Math.random() * 9);
    victim.hp = Math.max(0, victim.hp - dmg);
    summaries.push(`${enemy.name}→${victim.name.split(' ')[0]}(-${dmg})`);
  }

  const firstAlive = party.findIndex((m) => m.hp > 0);
  if (firstAlive === -1) {
    battle.phase = 'defeat';
    battle.log = 'PARTY KNOCKED OUT! Use Auto Recovery or start a New Battle.';
    return 'defeat';
  }

  battle.turnOrderIdx = firstAlive;
  battle.phase = 'player';
  battle.log = `ENEMY TURN: ${summaries.slice(0, 3).join(', ')}${summaries.length > 3 ? '…' : ''}. Your turn (${party[firstAlive].name})!`;
  return 'hurt';
}
