export interface BreachDaemon {
  id: string;
  name: string;
  rewardLabel: string;
  seq: string[];
  progress: number;
  uploaded: boolean;
}

export interface BreachState {
  size: number;
  matrix: string[][];
  used: boolean[][];
  buffer: string[];
  maxBuffer: number;
  selectMode: 'row' | 'col';
  activeIndex: number;
  daemons: BreachDaemon[];
  finished: boolean;
  success: boolean;
  eddiesEarned: number;
  freeHacksGranted: boolean;
  lastError: boolean;
}

const HEX_POOL = ['1C', '55', 'BD', 'E9', '7A'];

function randHex(): string {
  return HEX_POOL[Math.floor(Math.random() * HEX_POOL.length)];
}

function pickDistinctIndex(limit: number, exclude: Set<number>): number {
  const candidates: number[] = [];
  for (let i = 0; i < limit; i++) {
    if (!exclude.has(i)) candidates.push(i);
  }
  if (candidates.length === 0) return Math.floor(Math.random() * limit);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Generates a solvable 5x5 Cyberpunk 2077 Breach Protocol puzzle
 * with an alternating row->col path starting at Row 0.
 * Daemon 1 intentionally repeats its opening hex (e.g. 1C -> 1C) or chains cleanly.
 */
export function createBreachPuzzle(): BreachState {
  const size = 5;
  const maxBuffer = 6;
  const matrix: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => randHex())
  );
  const used: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  // Carve a guaranteed alternating path of 6 cells starting on row 0
  const path: [number, number][] = [];
  const visited = new Set<string>();
  let r = 0;
  let c = Math.floor(Math.random() * size);
  path.push([r, c]);
  visited.add(`${r},${c}`);

  for (let step = 1; step < maxBuffer; step++) {
    if (step % 2 === 1) {
      const usedRows = new Set<number>();
      for (let rr = 0; rr < size; rr++) {
        if (visited.has(`${rr},${c}`)) usedRows.add(rr);
      }
      r = pickDistinctIndex(size, usedRows);
    } else {
      const usedCols = new Set<number>();
      for (let cc = 0; cc < size; cc++) {
        if (visited.has(`${r},${cc}`)) usedCols.add(cc);
      }
      c = pickDistinctIndex(size, usedCols);
    }
    path.push([r, c]);
    visited.add(`${r},${c}`);
  }

  // Pick codes so step 0 and step 1 share the same hex (like 1C -> 1C in CP2077)
  const firstHex = randHex();
  const pathCodes = [firstHex, firstHex, randHex(), randHex(), randHex(), randHex()];
  path.forEach(([pr, pc], idx) => {
    matrix[pr][pc] = pathCodes[idx];
  });

  const daemons: BreachDaemon[] = [
    {
      id: 'icepick',
      name: 'ICEPICK',
      rewardLabel: '+12 RAM',
      seq: pathCodes.slice(0, 2), // e.g. [1C, 1C]
      progress: 0,
      uploaded: false,
    },
    {
      id: 'door-override',
      name: 'DOOR OVERRIDE',
      rewardLabel: 'UNLOCK VAULT + €$1,500',
      seq: pathCodes.slice(1, 4),
      progress: 0,
      uploaded: false,
    },
    {
      id: 'datamine-v3',
      name: 'DATAMINE_V3',
      rewardLabel: 'FREE HACKS 12s + €$2,500',
      seq: pathCodes.slice(3, 6),
      progress: 0,
      uploaded: false,
    },
  ];

  return {
    size,
    matrix,
    used,
    buffer: [],
    maxBuffer,
    selectMode: 'row',
    activeIndex: 0,
    daemons,
    finished: false,
    success: false,
    eddiesEarned: 0,
    freeHacksGranted: false,
    lastError: false,
  };
}

export function stepBreachPuzzle(state: BreachState, row: number, col: number): boolean {
  if (state.finished) return false;
  if (state.used[row]?.[col]) return false;
  if (state.selectMode === 'row' && row !== state.activeIndex) return false;
  if (state.selectMode === 'col' && col !== state.activeIndex) return false;

  const pickedHex = state.matrix[row][col];
  state.used[row][col] = true;
  state.buffer.push(pickedHex);

  // Alternate row <-> col
  if (state.selectMode === 'row') {
    state.selectMode = 'col';
    state.activeIndex = col;
  } else {
    state.selectMode = 'row';
    state.activeIndex = row;
  }

  let matchedAnyProgress = false;
  for (const d of state.daemons) {
    if (d.uploaded) continue;
    if (pickedHex === d.seq[d.progress]) {
      d.progress++;
      matchedAnyProgress = true;
      if (d.progress >= d.seq.length) {
        d.uploaded = true;
      }
    } else {
      // If it broke a partial match, check if it restarts at index 0
      d.progress = pickedHex === d.seq[0] ? 1 : 0;
    }
  }
  state.lastError = !matchedAnyProgress;

  const allUploaded = state.daemons.every((d) => d.uploaded);
  if (state.buffer.length >= state.maxBuffer || allUploaded) {
    state.finished = true;
    const uploadedCount = state.daemons.filter((d) => d.uploaded).length;
    state.success = uploadedCount > 0;
    if (state.daemons[1].uploaded) state.eddiesEarned += 1500;
    if (state.daemons[2].uploaded) {
      state.eddiesEarned += 2500;
      state.freeHacksGranted = true;
    }
    if (state.success && state.eddiesEarned === 0) {
      state.eddiesEarned = 500;
    }
  }

  return true;
}
