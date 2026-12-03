export type GwentRowType = 'melee' | 'ranged' | 'siege';
export type GwentAbility = 'none' | 'hero' | 'spy' | 'medic' | 'bond' | 'horn' | 'scorch' | 'decoy' | 'frost' | 'fog' | 'rain' | 'clear';

export interface GwentCard {
  uid: string;
  name: string;
  row: GwentRowType | 'special';
  power: number;
  hero: boolean;
  ability: GwentAbility;
  bondGroup?: string;
  tag: string;
  desc: string;
}

export interface GwentSide {
  name: string;
  hand: GwentCard[];
  deck: GwentCard[];
  discard: GwentCard[];
  rows: Record<GwentRowType, GwentCard[]>;
  horns: Record<GwentRowType, boolean>;
  gems: number;
  passed: boolean;
}

export interface GwentState {
  player: GwentSide;
  ai: GwentSide;
  weather: Record<GwentRowType, boolean>;
  round: number;
  turn: 'player' | 'ai';
  pendingAction: { type: 'horn' } | { type: 'decoy' } | { type: 'medic'; candidates: GwentCard[] } | null;
  matchOver: boolean;
  winner: 'player' | 'ai' | 'draw' | null;
  bet: number;
  rewardPaid: boolean;
  log: string;
}

let uidCounter = 1;
function getDefaultCardDesc(ability: GwentAbility, row: GwentRowType | 'special', hero: boolean): string {
  if (ability === 'spy') return "Spy: place on your opponent's row and draw 2 cards from your deck.";
  if (ability === 'medic' && hero) return 'Hero Medic: immune to weather/Scorch and revives 1 non-Hero unit from your discard pile.';
  if (ability === 'medic') return 'Medic: immediately revives 1 non-Hero unit from your discard pile.';
  if (ability === 'bond') return 'Tight Bond: multiplies its strength by the number of matching copies in the same row.';
  if (ability === 'horn') return "Commander's Horn: choose one of your rows to double (×2) its non-Hero strength.";
  if (ability === 'scorch') return 'Scorch: destroys the strongest non-Hero unit(s) across both sides of the board.';
  if (ability === 'decoy') return 'Decoy: returns a non-Hero unit from your board back to your hand to reuse it.';
  if (ability === 'frost') return 'Biting Frost: sets the strength of all non-Hero Melee units to 1.';
  if (ability === 'fog') return 'Impenetrable Fog: sets the strength of all non-Hero Ranged units to 1.';
  if (ability === 'rain') return 'Torrential Rain: sets the strength of all non-Hero Siege units to 1.';
  if (ability === 'clear') return 'Clear Weather: removes all active weather effects from the board.';
  if (hero) return "Hero Card: pure strength immune to weather, Commander's Horn, and Scorch.";
  return `Standard ${row === 'melee' ? 'Melee' : row === 'ranged' ? 'Ranged' : 'Siege'} combat unit.`;
}

function makeCard(
  name: string,
  row: GwentRowType | 'special',
  power: number,
  ability: GwentAbility,
  tag: string,
  opts?: { hero?: boolean; bondGroup?: string }
): GwentCard {
  const isHero = Boolean(opts?.hero) || ability === 'hero';
  return {
    uid: `gw-${uidCounter++}`,
    name,
    row,
    power,
    hero: isHero,
    ability,
    bondGroup: opts?.bondGroup,
    tag,
    desc: getDefaultCardDesc(ability, row, isHero),
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildNorthernRealmsDeck(): GwentCard[] {
  return shuffle([
    makeCard('Geralt of Rivia', 'melee', 15, 'hero', 'HERO', { hero: true }),
    makeCard('Cirilla', 'melee', 15, 'hero', 'HERO', { hero: true }),
    makeCard('Yennefer', 'ranged', 7, 'medic', 'HERO · MEDIC', { hero: true }),
    makeCard('Vernon Roche', 'melee', 10, 'hero', 'HERO', { hero: true }),
    makeCard('Dijkstra', 'melee', 4, 'spy', 'SPY (+2)'),
    makeCard('Thaler', 'siege', 1, 'spy', 'SPY (+2)'),
    makeCard('Dun Banner Medic', 'siege', 5, 'medic', 'MEDIC'),
    makeCard('Blue Stripes', 'melee', 4, 'bond', 'BOND ×2', { bondGroup: 'stripes' }),
    makeCard('Blue Stripes', 'melee', 4, 'bond', 'BOND ×2', { bondGroup: 'stripes' }),
    makeCard('Crinfrid Reaver', 'ranged', 5, 'bond', 'BOND ×2', { bondGroup: 'crinfrid' }),
    makeCard('Crinfrid Reaver', 'ranged', 5, 'bond', 'BOND ×2', { bondGroup: 'crinfrid' }),
    makeCard('Catapult', 'siege', 8, 'none', 'SIEGE'),
    makeCard('Ballista', 'siege', 6, 'none', 'SIEGE'),
    makeCard('Keira Metz', 'ranged', 5, 'none', 'RANGED'),
    makeCard("Commander's Horn", 'special', 0, 'horn', '×2 ROW'),
    makeCard('Scorch', 'special', 0, 'scorch', 'BURN MAX'),
    makeCard('Decoy', 'special', 0, 'decoy', 'SWAP'),
    makeCard('Biting Frost', 'special', 0, 'frost', 'MELEE=1'),
    makeCard('Clear Weather', 'special', 0, 'clear', 'SUN'),
  ]);
}

function buildNilfgaardDeck(): GwentCard[] {
  return shuffle([
    makeCard('Letho of Gulet', 'melee', 10, 'hero', 'HERO', { hero: true }),
    makeCard('Tibor Eggebracht', 'ranged', 10, 'hero', 'HERO', { hero: true }),
    makeCard('Menno Coehoorn', 'melee', 10, 'medic', 'HERO · MEDIC', { hero: true }),
    makeCard('Stefan Skellen', 'melee', 9, 'spy', 'SPY (+2)'),
    makeCard('Vattier de Rideaux', 'melee', 4, 'spy', 'SPY (+2)'),
    makeCard('Etolian Auxiliaries', 'ranged', 1, 'medic', 'MEDIC'),
    makeCard('Impera Brigade', 'melee', 3, 'bond', 'BOND ×2', { bondGroup: 'impera' }),
    makeCard('Impera Brigade', 'melee', 3, 'bond', 'BOND ×2', { bondGroup: 'impera' }),
    makeCard('Nausicaa Cavalry', 'melee', 2, 'bond', 'BOND ×2', { bondGroup: 'nausicaa' }),
    makeCard('Nausicaa Cavalry', 'melee', 2, 'bond', 'BOND ×2', { bondGroup: 'nausicaa' }),
    makeCard('Black Infantry', 'ranged', 10, 'none', 'RANGED'),
    makeCard('Heavy Zerrikanian', 'siege', 10, 'none', 'SIEGE'),
    makeCard('Mangonel', 'siege', 6, 'none', 'SIEGE'),
    makeCard('Cynthia', 'ranged', 4, 'none', 'RANGED'),
    makeCard('Impenetrable Fog', 'special', 0, 'fog', 'RANGED=1'),
    makeCard('Torrential Rain', 'special', 0, 'rain', 'SIEGE=1'),
    makeCard('Scorch', 'special', 0, 'scorch', 'BURN MAX'),
    makeCard('Clear Weather', 'special', 0, 'clear', 'SUN'),
  ]);
}

export function createGwentMatch(bet = 100): GwentState {
  const pDeck = buildNorthernRealmsDeck();
  const aDeck = buildNilfgaardDeck();

  return {
    player: {
      name: 'GERALT · NORTHERN REALMS',
      hand: pDeck.slice(0, 10),
      deck: pDeck.slice(10),
      discard: [],
      rows: { melee: [], ranged: [], siege: [] },
      horns: { melee: false, ranged: false, siege: false },
      gems: 2,
      passed: false,
    },
    ai: {
      name: 'EMHYR · NILFGAARD',
      hand: aDeck.slice(0, 10),
      deck: aDeck.slice(10),
      discard: [],
      rows: { melee: [], ranged: [], siege: [] },
      horns: { melee: false, ranged: false, siege: false },
      gems: 2,
      passed: false,
    },
    weather: { melee: false, ranged: false, siege: false },
    round: 1,
    turn: 'player',
    pendingAction: null,
    matchOver: false,
    winner: null,
    bet,
    rewardPaid: false,
    log: 'ROUND 1 — PLAY A CARD FROM YOUR HAND OR PASS.',
  };
}

export function getCardEffectivePower(
  card: GwentCard,
  rowCards: GwentCard[],
  weatherActive: boolean,
  hornActive: boolean
): number {
  if (card.row === 'special') return 0;
  if (card.hero) return card.power;

  let val = weatherActive ? 1 : card.power;

  if (card.ability === 'bond' && card.bondGroup) {
    const copies = rowCards.filter((c) => c.bondGroup === card.bondGroup).length;
    if (copies > 1) val *= copies;
  }

  if (hornActive) {
    val *= 2;
  }

  return val;
}

export function getRowTotal(side: GwentSide, row: GwentRowType, weather: Record<GwentRowType, boolean>): number {
  const cards = side.rows[row];
  return cards.reduce((sum, c) => sum + getCardEffectivePower(c, cards, weather[row], side.horns[row]), 0);
}

export function getSideTotal(side: GwentSide, weather: Record<GwentRowType, boolean>): number {
  return (
    getRowTotal(side, 'melee', weather) +
    getRowTotal(side, 'ranged', weather) +
    getRowTotal(side, 'siege', weather)
  );
}

function drawCards(side: GwentSide, count: number): number {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    const next = side.deck.shift();
    if (next) {
      side.hand.push(next);
      drawn++;
    }
  }
  return drawn;
}

function applyScorch(state: GwentState): string {
  let maxPow = 0;
  const candidates: { side: GwentSide; row: GwentRowType; card: GwentCard }[] = [];

  for (const side of [state.player, state.ai]) {
    for (const row of ['melee', 'ranged', 'siege'] as GwentRowType[]) {
      for (const card of side.rows[row]) {
        if (card.hero) continue;
        const pow = getCardEffectivePower(card, side.rows[row], state.weather[row], side.horns[row]);
        if (pow > maxPow) {
          maxPow = pow;
          candidates.length = 0;
          candidates.push({ side, row, card });
        } else if (pow === maxPow && pow > 0) {
          candidates.push({ side, row, card });
        }
      }
    }
  }

  if (candidates.length === 0) return 'SCORCH: NO NON-HERO TARGETS.';
  for (const hit of candidates) {
    hit.side.rows[hit.row] = hit.side.rows[hit.row].filter((c) => c.uid !== hit.card.uid);
    hit.side.discard.push(hit.card);
  }
  return `SCORCH BURNED ${candidates.length} CARD(S) AT ${maxPow} STR!`;
}

export type GwentSfxKind = 'card' | 'horn' | 'weather' | 'scorch' | 'pass' | 'win' | 'lose';

export function playPlayerCard(state: GwentState, cardUid: string): GwentSfxKind | null {
  if (state.matchOver || state.turn !== 'player' || state.pendingAction) return null;
  const idx = state.player.hand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return null;

  const [card] = state.player.hand.splice(idx, 1);
  let sfx: GwentSfxKind = 'card';

  if (card.row === 'special') {
    if (card.ability === 'frost') {
      state.weather.melee = true;
      state.player.discard.push(card);
      state.log = 'YOU PLAYED BITING FROST — MELEE REDUCED TO 1!';
      sfx = 'weather';
    } else if (card.ability === 'fog') {
      state.weather.ranged = true;
      state.player.discard.push(card);
      state.log = 'YOU PLAYED IMPENETRABLE FOG — RANGED REDUCED TO 1!';
      sfx = 'weather';
    } else if (card.ability === 'rain') {
      state.weather.siege = true;
      state.player.discard.push(card);
      state.log = 'YOU PLAYED TORRENTIAL RAIN — SIEGE REDUCED TO 1!';
      sfx = 'weather';
    } else if (card.ability === 'clear') {
      state.weather = { melee: false, ranged: false, siege: false };
      state.player.discard.push(card);
      state.log = 'CLEAR WEATHER — ALL WEATHER EFFECTS REMOVED!';
      sfx = 'weather';
    } else if (card.ability === 'scorch') {
      state.player.discard.push(card);
      state.log = applyScorch(state);
      sfx = 'scorch';
    } else if (card.ability === 'horn') {
      state.player.discard.push(card);
      state.pendingAction = { type: 'horn' };
      state.log = "COMMANDER'S HORN — CLICK A ROW TO DOUBLE ITS STRENGTH!";
      return 'horn';
    } else if (card.ability === 'decoy') {
      const hasTarget = (['melee', 'ranged', 'siege'] as GwentRowType[]).some((r) =>
        state.player.rows[r].some((c) => !c.hero)
      );
      if (hasTarget) {
        state.player.discard.push(card);
        state.pendingAction = { type: 'decoy' };
        state.log = 'DECOY — CLICK ONE OF YOUR NON-HERO CARDS ON THE BOARD TO RETURN IT.';
        return 'card';
      } else {
        state.player.discard.push(card);
        state.log = 'DECOY PLAYED WITH NO NON-HERO UNITS TO RECALL.';
      }
    }
  } else if (card.ability === 'spy') {
    // Spy goes to opponent's row and draws 2 cards
    state.ai.rows[card.row].push(card);
    const drawn = drawCards(state.player, 2);
    state.log = `SPY ${card.name.toUpperCase()} DEPLOYED (+${card.power} TO RIVAL, DREW ${drawn} CARDS).`;
  } else {
    state.player.rows[card.row].push(card);
    state.log = `PLAYED ${card.name.toUpperCase()} (${card.power}) ON ${card.row.toUpperCase()}.`;

    if (card.ability === 'medic') {
      const revivable = state.player.discard.filter((c) => c.row !== 'special' && !c.hero);
      if (revivable.length > 0) {
        state.pendingAction = { type: 'medic', candidates: revivable };
        state.log = `MEDIC ${card.name.toUpperCase()} — CHOOSE A CARD FROM DISCARD TO REVIVE!`;
        return 'card';
      }
    }
  }

  advanceTurnAfterMove(state);
  return sfx;
}

export function resolvePendingHorn(state: GwentState, row: GwentRowType): boolean {
  if (state.pendingAction?.type !== 'horn') return false;
  state.player.horns[row] = true;
  state.pendingAction = null;
  state.log = `COMMANDER'S HORN BLOWN ON ${row.toUpperCase()} (×2)!`;
  advanceTurnAfterMove(state);
  return true;
}

export function resolvePendingDecoy(state: GwentState, cardUid: string): boolean {
  if (state.pendingAction?.type !== 'decoy') return false;
  for (const row of ['melee', 'ranged', 'siege'] as GwentRowType[]) {
    const idx = state.player.rows[row].findIndex((c) => c.uid === cardUid && !c.hero);
    if (idx !== -1) {
      const [picked] = state.player.rows[row].splice(idx, 1);
      state.player.hand.push(picked);
      state.pendingAction = null;
      state.log = `DECOY RECALLED ${picked.name.toUpperCase()} TO YOUR HAND!`;
      advanceTurnAfterMove(state);
      return true;
    }
  }
  return false;
}

export function resolvePendingMedic(state: GwentState, cardUid: string): boolean {
  if (state.pendingAction?.type !== 'medic') return false;
  const idx = state.player.discard.findIndex((c) => c.uid === cardUid && c.row !== 'special' && !c.hero);
  if (idx === -1) return false;
  const [revived] = state.player.discard.splice(idx, 1);
  if (revived.row !== 'special') {
    state.player.rows[revived.row].push(revived);
    state.log = `MEDIC REVIVED ${revived.name.toUpperCase()} (${revived.power})!`;
  }
  state.pendingAction = null;
  advanceTurnAfterMove(state);
  return true;
}

export function playerPassRound(state: GwentState): GwentSfxKind {
  if (state.matchOver || state.turn !== 'player' || state.pendingAction) return 'pass';
  state.player.passed = true;
  state.log = 'YOU PASSED THE ROUND.';
  advanceTurnAfterMove(state);
  return 'pass';
}

function advanceTurnAfterMove(state: GwentState): void {
  if (state.player.hand.length === 0) state.player.passed = true;
  if (state.ai.hand.length === 0) state.ai.passed = true;

  if (state.player.passed && state.ai.passed) {
    concludeRound(state);
    return;
  }

  if (state.turn === 'player') {
    state.turn = state.ai.passed ? 'player' : 'ai';
  } else {
    state.turn = state.player.passed ? 'ai' : 'player';
  }
}

function concludeRound(state: GwentState): void {
  const pScore = getSideTotal(state.player, state.weather);
  const aScore = getSideTotal(state.ai, state.weather);

  let roundMsg = '';
  if (pScore > aScore) {
    state.ai.gems = Math.max(0, state.ai.gems - 1);
    roundMsg = `ROUND ${state.round} WON (${pScore} vs ${aScore})!`;
  } else if (aScore > pScore) {
    state.player.gems = Math.max(0, state.player.gems - 1);
    roundMsg = `ROUND ${state.round} LOST (${pScore} vs ${aScore}).`;
  } else {
    state.player.gems = Math.max(0, state.player.gems - 1);
    state.ai.gems = Math.max(0, state.ai.gems - 1);
    roundMsg = `ROUND ${state.round} DRAW (${pScore} vs ${aScore})!`;
  }

  if (state.player.gems === 0 || state.ai.gems === 0) {
    state.matchOver = true;
    if (state.ai.gems === 0 && state.player.gems > 0) {
      state.winner = 'player';
      state.log = `${roundMsg} VICTORY — YOU WON +${state.bet} CROWNS!`;
    } else if (state.player.gems === 0 && state.ai.gems > 0) {
      state.winner = 'ai';
      state.log = `${roundMsg} DEFEAT — EMHYR TAKES THE MATCH.`;
    } else {
      state.winner = 'draw';
      state.log = `${roundMsg} MATCH ENDED IN A DRAW.`;
    }
    return;
  }

  // Clear board to discard for next round
  for (const side of [state.player, state.ai]) {
    for (const row of ['melee', 'ranged', 'siege'] as GwentRowType[]) {
      side.discard.push(...side.rows[row]);
      side.rows[row] = [];
      side.horns[row] = false;
    }
    side.passed = false;
  }
  state.weather = { melee: false, ranged: false, siege: false };
  state.round++;
  state.turn = 'player';
  state.log = `${roundMsg} STARTING ROUND ${state.round}!`;
}

export function stepAiTurn(state: GwentState): GwentSfxKind {
  if (state.matchOver || state.turn !== 'ai') return 'pass';

  const pTotal = getSideTotal(state.player, state.weather);
  const aTotal = getSideTotal(state.ai, state.weather);

  // If player passed and AI is already ahead, pass immediately to save cards
  if (state.player.passed && aTotal > pTotal) {
    state.ai.passed = true;
    state.log = 'EMHYR PASSED (AHEAD ON POINTS).';
    advanceTurnAfterMove(state);
    return 'pass';
  }

  // Strategic pass if way behind in round 1 with gems left
  if (state.ai.gems === 2 && !state.player.passed && pTotal - aTotal > 22 && state.ai.hand.length > 3) {
    state.ai.passed = true;
    state.log = 'EMHYR PASSED TO CONSERVE CARDS.';
    advanceTurnAfterMove(state);
    return 'pass';
  }

  if (state.ai.hand.length === 0) {
    state.ai.passed = true;
    advanceTurnAfterMove(state);
    return 'pass';
  }

  // Choose best card: Spy -> Weather if player row > 14 -> Unit -> Clear -> Pass
  let pickIdx = state.ai.hand.findIndex((c) => c.ability === 'spy');
  if (pickIdx === -1) {
    const pMelee = getRowTotal(state.player, 'melee', state.weather);
    const pRanged = getRowTotal(state.player, 'ranged', state.weather);
    const pSiege = getRowTotal(state.player, 'siege', state.weather);
    if (pRanged >= 12) pickIdx = state.ai.hand.findIndex((c) => c.ability === 'fog');
    if (pickIdx === -1 && pSiege >= 12) pickIdx = state.ai.hand.findIndex((c) => c.ability === 'rain');
    if (pickIdx === -1 && pMelee >= 14) pickIdx = state.ai.hand.findIndex((c) => c.ability === 'frost');
  }
  if (pickIdx === -1) {
    // Pick highest power unit
    let bestPow = -1;
    state.ai.hand.forEach((c, i) => {
      if (c.row !== 'special' && c.power > bestPow) {
        bestPow = c.power;
        pickIdx = i;
      }
    });
  }
  if (pickIdx === -1) pickIdx = 0;

  const [card] = state.ai.hand.splice(pickIdx, 1);
  let sfx: GwentSfxKind = 'card';

  if (card.row === 'special') {
    state.ai.discard.push(card);
    if (card.ability === 'fog') {
      state.weather.ranged = true;
      state.log = 'EMHYR PLAYED IMPENETRABLE FOG!';
      sfx = 'weather';
    } else if (card.ability === 'rain') {
      state.weather.siege = true;
      state.log = 'EMHYR PLAYED TORRENTIAL RAIN!';
      sfx = 'weather';
    } else if (card.ability === 'frost') {
      state.weather.melee = true;
      state.log = 'EMHYR PLAYED BITING FROST!';
      sfx = 'weather';
    } else if (card.ability === 'clear') {
      state.weather = { melee: false, ranged: false, siege: false };
      state.log = 'EMHYR PLAYED CLEAR WEATHER!';
      sfx = 'weather';
    } else if (card.ability === 'scorch') {
      state.log = `EMHYR: ${applyScorch(state)}`;
      sfx = 'scorch';
    }
  } else if (card.ability === 'spy') {
    state.player.rows[card.row].push(card);
    const drawn = drawCards(state.ai, 2);
    state.log = `EMHYR PLAYED SPY ${card.name.toUpperCase()} (+${card.power} TO YOU, DREW ${drawn}).`;
  } else {
    state.ai.rows[card.row].push(card);
    state.log = `EMHYR PLAYED ${card.name.toUpperCase()} (${card.power}) ON ${card.row.toUpperCase()}.`;
    if (card.ability === 'medic') {
      const rev = state.ai.discard.find((c) => c.row !== 'special' && !c.hero);
      if (rev && rev.row !== 'special') {
        state.ai.discard = state.ai.discard.filter((c) => c.uid !== rev.uid);
        state.ai.rows[rev.row].push(rev);
        state.log = `EMHYR MEDIC REVIVED ${rev.name.toUpperCase()} (${rev.power})!`;
      }
    }
  }

  advanceTurnAfterMove(state);
  return sfx;
}
