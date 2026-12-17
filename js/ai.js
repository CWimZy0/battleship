/**
 * Battleship Game - AI Opponent
 * Smart tactical AI with Hunt, Target, and Line-locking modes.
 */

class BattleshipAI {
  constructor(boardSize = 10, difficulty = 'hard') {
    this.boardSize = boardSize;
    this.difficulty = difficulty; // 'normal' | 'hard'
    this.reset();
  }

  reset() {
    this.shotsFired = new Set(); // Strings "x,y"
    this.activeHits = [];        // Array of {x, y} for currently attacked unsunk ship
    this.huntTargetQueue = [];   // Explicit queue of {x, y} to shoot next
  }

  setDifficulty(difficulty) {
    this.difficulty = difficulty;
  }

  /**
   * Has the AI already fired at (x, y) or is it a known miss/halo?
   */
  hasShot(x, y) {
    return this.shotsFired.has(`${x},${y}`);
  }

  recordShot(x, y) {
    this.shotsFired.add(`${x},${y}`);
  }

  /**
   * Register auto-marked halo cells around a sunken ship so AI never fires at them
   */
  recordHalo(haloCells) {
    if (!haloCells || !Array.isArray(haloCells)) return;
    haloCells.forEach(c => {
      this.shotsFired.add(`${c.x},${c.y}`);
    });
  }

  /**
   * Decides next coordinates to shoot
   * @param {Board} playerBoard Reference to player's board (used to inspect remaining ship sizes)
   * @returns {{x: number, y: number}}
   */
  getNextShot(playerBoard) {
    // 1. If we have coordinates queued from targeting, use them
    while (this.huntTargetQueue.length > 0) {
      const candidate = this.huntTargetQueue.shift();
      if (!this.hasShot(candidate.x, candidate.y)) {
        return candidate;
      }
    }

    // 2. Target Mode: We have damaged an enemy ship that is not yet sunk
    if (this.activeHits.length > 0) {
      const target = this.getTargetShot();
      if (target) return target;
    }

    // 3. Hunt Mode: Search for undamaged ships
    return this.getHuntShot(playerBoard);
  }

  /**
   * Tactical targeting when one or more segments of a ship are hit
   */
  getTargetShot() {
    // Case A: Exactly 1 hit -> Test orthogonal neighbors (Up, Right, Down, Left)
    if (this.activeHits.length === 1) {
      const hit = this.activeHits[0];
      const neighbors = [
        { x: hit.x, y: hit.y - 1 }, // Up
        { x: hit.x + 1, y: hit.y }, // Right
        { x: hit.x, y: hit.y + 1 }, // Down
        { x: hit.x - 1, y: hit.y }  // Left
      ];

      // Shuffle neighbors to avoid predictable directional bias
      for (let i = neighbors.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [neighbors[i], neighbors[j]] = [neighbors[j], neighbors[i]];
      }

      for (const n of neighbors) {
        if (n.x >= 0 && n.x < this.boardSize && n.y >= 0 && n.y < this.boardSize) {
          if (!this.hasShot(n.x, n.y)) {
            return n;
          }
        }
      }
    }

    // Case B: 2 or more hits -> Orientation is established! Fire at the ends of the line
    if (this.activeHits.length >= 2) {
      const isHorizontal = this.activeHits[0].y === this.activeHits[1].y;

      if (isHorizontal) {
        const y = this.activeHits[0].y;
        const xCoords = this.activeHits.map(h => h.x).sort((a, b) => a - b);
        const minX = xCoords[0];
        const maxX = xCoords[xCoords.length - 1];

        const ends = [];
        if (minX - 1 >= 0 && !this.hasShot(minX - 1, y)) {
          ends.push({ x: minX - 1, y });
        }
        if (maxX + 1 < this.boardSize && !this.hasShot(maxX + 1, y)) {
          ends.push({ x: maxX + 1, y });
        }

        if (ends.length > 0) {
          return ends[Math.floor(Math.random() * ends.length)];
        }
      } else {
        const x = this.activeHits[0].x;
        const yCoords = this.activeHits.map(h => h.y).sort((a, b) => a - b);
        const minY = yCoords[0];
        const maxY = yCoords[yCoords.length - 1];

        const ends = [];
        if (minY - 1 >= 0 && !this.hasShot(x, minY - 1)) {
          ends.push({ x, y: minY - 1 });
        }
        if (maxY + 1 < this.boardSize && !this.hasShot(x, maxY + 1)) {
          ends.push({ x, y: maxY + 1 });
        }

        if (ends.length > 0) {
          return ends[Math.floor(Math.random() * ends.length)];
        }
      }
    }

    // Fallback: If for any reason line targets are blocked, try any neighbor of any hit
    for (const hit of this.activeHits) {
      const neighbors = [
        { x: hit.x, y: hit.y - 1 },
        { x: hit.x + 1, y: hit.y },
        { x: hit.x, y: hit.y + 1 },
        { x: hit.x - 1, y: hit.y }
      ];
      for (const n of neighbors) {
        if (n.x >= 0 && n.x < this.boardSize && n.y >= 0 && n.y < this.boardSize) {
          if (!this.hasShot(n.x, n.y)) {
            return n;
          }
        }
      }
    }

    return null;
  }

  /**
   * General Hunt mode targeting
   */
  getHuntShot(playerBoard) {
    const unshotCells = [];
    for (let y = 0; y < this.boardSize; y++) {
      for (let x = 0; x < this.boardSize; x++) {
        if (!this.hasShot(x, y)) {
          unshotCells.push({ x, y });
        }
      }
    }

    if (unshotCells.length === 0) {
      return { x: 0, y: 0 };
    }

    if (this.difficulty === 'normal') {
      return unshotCells[Math.floor(Math.random() * unshotCells.length)];
    }

    // Hard difficulty: Parity checkerboard + space feasibility analysis
    const aliveShips = playerBoard ? playerBoard.getAliveShips() : [];
    const minShipSize = aliveShips.length > 0
      ? Math.min(...aliveShips.map(s => s.size))
      : 1;

    // Filter by parity grid: (x + y) % minShipSize === 0
    let candidates = unshotCells.filter(c => (c.x + c.y) % minShipSize === 0);

    // Also filter cells where a ship of minShipSize could fit (no narrow pockets)
    if (minShipSize > 1) {
      const feasible = candidates.filter(c => this.canShipFitAt(c.x, c.y, minShipSize));
      if (feasible.length > 0) {
        candidates = feasible;
      }
    }

    if (candidates.length === 0) {
      candidates = unshotCells;
    }

    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  /**
   * Checks if a ship of required size could fit horizontally or vertically through (x, y)
   */
  canShipFitAt(x, y, size) {
    // Check horizontal span
    let hCount = 1;
    // Left
    for (let dx = 1; dx < size; dx++) {
      const nx = x - dx;
      if (nx >= 0 && !this.hasShot(nx, y)) hCount++;
      else break;
    }
    // Right
    for (let dx = 1; dx < size; dx++) {
      const nx = x + dx;
      if (nx < this.boardSize && !this.hasShot(nx, y)) hCount++;
      else break;
    }
    if (hCount >= size) return true;

    // Check vertical span
    let vCount = 1;
    // Up
    for (let dy = 1; dy < size; dy++) {
      const ny = y - dy;
      if (ny >= 0 && !this.hasShot(x, ny)) vCount++;
      else break;
    }
    // Down
    for (let dy = 1; dy < size; dy++) {
      const ny = y + dy;
      if (ny < this.boardSize && !this.hasShot(x, ny)) vCount++;
      else break;
    }
    return vCount >= size;
  }

  /**
   * Process result of AI shot
   */
  processAttackResult(attackResult) {
    const { x, y, status, ship, haloCells } = attackResult;
    this.recordShot(x, y);

    if (status === 'hit') {
      this.activeHits.push({ x, y });
    } else if (status === 'sunk') {
      this.activeHits.push({ x, y });
      
      // Auto-record all halo cells
      if (haloCells && Array.isArray(haloCells)) {
        this.recordHalo(haloCells);
      }

      // Remove hits that belonged to this sunken ship
      if (ship) {
        const sunkCoords = ship.getCoordinates();
        this.activeHits = this.activeHits.filter(
          h => !sunkCoords.some(sc => sc.x === h.x && sc.y === h.y)
        );
      } else {
        this.activeHits = [];
      }

      // Purge target queue of any cells that have now been marked as halo/shot
      this.huntTargetQueue = this.huntTargetQueue.filter(
        c => !this.hasShot(c.x, c.y)
      );
    }
  }
}

// Export for Node.js test environment or browser global
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BattleshipAI };
} else {
  window.BattleshipAI = BattleshipAI;
}
