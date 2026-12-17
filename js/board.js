/**
 * Battleship Game - Board & Ship Models
 * Supports English coordinates (A-J, 1-10) and standard buffer rules.
 */

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const BOARD_SIZE = 10;

// Default fleet specified by user: exactly one of each 1x4, 1x3, 1x2, 1x1
const DEFAULT_FLEET_CONFIG = [
  { type: 'battleship', size: 4, name: 'Battleship (1x4)' },
  { type: 'cruiser',    size: 3, name: 'Cruiser (1x3)' },
  { type: 'destroyer',  size: 2, name: 'Destroyer (1x2)' },
  { type: 'patrol',     size: 1, name: 'Patrol Boat (1x1)' }
];

// Classic Russian naval battle fleet (10 ships)
const CLASSIC_FLEET_CONFIG = [
  { type: 'battleship', size: 4, name: 'Battleship (1x4)' },
  { type: 'cruiser',    size: 3, name: 'Cruiser 1 (1x3)' },
  { type: 'cruiser',    size: 3, name: 'Cruiser 2 (1x3)' },
  { type: 'destroyer',  size: 2, name: 'Destroyer 1 (1x2)' },
  { type: 'destroyer',  size: 2, name: 'Destroyer 2 (1x2)' },
  { type: 'destroyer',  size: 2, name: 'Destroyer 3 (1x2)' },
  { type: 'patrol',     size: 1, name: 'Patrol Boat 1 (1x1)' },
  { type: 'patrol',     size: 1, name: 'Patrol Boat 2 (1x1)' },
  { type: 'patrol',     size: 1, name: 'Patrol Boat 3 (1x1)' },
  { type: 'patrol',     size: 1, name: 'Patrol Boat 4 (1x1)' }
];

class Ship {
  constructor(id, size, name) {
    this.id = id;
    this.size = size;
    this.name = name;
    this.x = null;
    this.y = null;
    this.isVertical = false;
    this.hits = []; // Array of {x, y}
  }

  place(x, y, isVertical) {
    this.x = x;
    this.y = y;
    this.isVertical = isVertical;
    this.hits = [];
  }

  unplace() {
    this.x = null;
    this.y = null;
    this.hits = [];
  }

  isPlaced() {
    return this.x !== null && this.y !== null;
  }

  getCoordinates() {
    if (!this.isPlaced()) return [];
    const coords = [];
    for (let i = 0; i < this.size; i++) {
      coords.push({
        x: this.isVertical ? this.x : this.x + i,
        y: this.isVertical ? this.y + i : this.y
      });
    }
    return coords;
  }

  registerHit(x, y) {
    if (!this.hits.some(h => h.x === x && h.y === y)) {
      this.hits.push({ x, y });
    }
    return this.isSunk();
  }

  isSunk() {
    return this.hits.length >= this.size;
  }
}

class Board {
  constructor(size = BOARD_SIZE) {
    this.size = size;
    this.grid = [];
    this.ships = [];
    this.resetGrid();
  }

  resetGrid() {
    this.grid = [];
    for (let y = 0; y < this.size; y++) {
      const row = [];
      for (let x = 0; x < this.size; x++) {
        row.push({
          x,
          y,
          ship: null,
          state: 'empty' // 'empty' | 'miss' | 'hit'
        });
      }
      this.grid.push(row);
    }
    this.ships = [];
  }

  /**
   * Convert x, y indices (0-9) to English coordinate label like A1, B7, J10
   */
  static getCoordLabel(x, y) {
    if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE) return '??';
    return `${LETTERS[x]}${y + 1}`;
  }

  /**
   * Checks whether a ship of given size can be placed at (x, y).
   * Enforces 1-cell distance buffer around ships (including diagonals).
   */
  canPlaceShip(size, startX, startY, isVertical, excludeShipId = null) {
    // 1. Check boundary conditions
    if (isVertical) {
      if (startX < 0 || startX >= this.size || startY < 0 || startY + size > this.size) {
        return false;
      }
    } else {
      if (startY < 0 || startY >= this.size || startX < 0 || startX + size > this.size) {
        return false;
      }
    }

    // 2. Check overlap and 1-cell halo rule (no touching horizontally, vertically, or diagonally)
    for (let i = 0; i < size; i++) {
      const cx = isVertical ? startX : startX + i;
      const cy = isVertical ? startY + i : startY;

      // Check all 8 surrounding cells and the cell itself
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const nx = cx + dx;
          const ny = cy + dy;

          if (nx >= 0 && nx < this.size && ny >= 0 && ny < this.size) {
            const cell = this.grid[ny][nx];
            if (cell.ship && cell.ship.id !== excludeShipId) {
              return false; // Cell or adjacent cell occupied by another ship
            }
          }
        }
      }
    }

    return true;
  }

  /**
   * Place a ship on the board
   */
  placeShip(ship, x, y, isVertical) {
    if (!this.canPlaceShip(ship.size, x, y, isVertical, ship.id)) {
      return false;
    }

    // If already on board, remove from previous cells
    this.removeShip(ship.id);

    ship.place(x, y, isVertical);
    const coords = ship.getCoordinates();
    coords.forEach(coord => {
      this.grid[coord.y][coord.x].ship = ship;
    });

    if (!this.ships.some(s => s.id === ship.id)) {
      this.ships.push(ship);
    }
    return true;
  }

  /**
   * Remove a ship from the board
   */
  removeShip(shipId) {
    const idx = this.ships.findIndex(s => s.id === shipId);
    if (idx !== -1) {
      const ship = this.ships[idx];
      const coords = ship.getCoordinates();
      coords.forEach(c => {
        if (this.grid[c.y] && this.grid[c.y][c.x]) {
          this.grid[c.y][c.x].ship = null;
        }
      });
      ship.unplace();
      this.ships.splice(idx, 1);
    }
  }

  /**
   * Clears all placed ships and resets cells
   */
  clear() {
    this.resetGrid();
  }

  /**
   * Calculates all surrounding cells of a ship that are on the board
   */
  getShipSurroundings(ship) {
    const surroundings = [];
    const shipCoords = ship.getCoordinates();
    const shipCoordSet = new Set(shipCoords.map(c => `${c.x},${c.y}`));

    shipCoords.forEach(c => {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          const key = `${nx},${ny}`;
          if (nx >= 0 && nx < this.size && ny >= 0 && ny < this.size) {
            if (!shipCoordSet.has(key) && !surroundings.some(sc => sc.x === nx && sc.y === ny)) {
              surroundings.push({ x: nx, y: ny });
            }
          }
        }
      }
    });

    return surroundings;
  }

  /**
   * Process incoming shot at (x, y)
   * Returns:
   *  - { status: 'invalid' } if out of bounds or already shot
   *  - { status: 'miss', x, y }
   *  - { status: 'hit', x, y, ship }
   *  - { status: 'sunk', x, y, ship, haloCells, allSunk }
   */
  receiveAttack(x, y) {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) {
      return { status: 'invalid', message: 'Out of bounds' };
    }

    const cell = this.grid[y][x];
    if (cell.state !== 'empty') {
      return { status: 'invalid', message: 'Cell already attacked' };
    }

    if (!cell.ship) {
      cell.state = 'miss';
      return { status: 'miss', x, y, label: Board.getCoordLabel(x, y) };
    }

    // It's a hit!
    cell.state = 'hit';
    const ship = cell.ship;
    const isSunk = ship.registerHit(x, y);

    if (isSunk) {
      // Auto-mark the halo surrounding the sunk ship as miss
      const haloCells = this.getShipSurroundings(ship);
      const newMisses = [];
      haloCells.forEach(hc => {
        const hCell = this.grid[hc.y][hc.x];
        if (hCell.state === 'empty') {
          hCell.state = 'miss';
          newMisses.push({ x: hc.x, y: hc.y, label: Board.getCoordLabel(hc.x, hc.y) });
        }
      });

      const allSunk = this.isAllSunk();
      return {
        status: 'sunk',
        x,
        y,
        label: Board.getCoordLabel(x, y),
        ship,
        haloCells: newMisses,
        allSunk
      };
    }

    return {
      status: 'hit',
      x,
      y,
      label: Board.getCoordLabel(x, y),
      ship
    };
  }

  isAllSunk() {
    return this.ships.length > 0 && this.ships.every(ship => ship.isSunk());
  }

  getSunkShips() {
    return this.ships.filter(ship => ship.isSunk());
  }

  getAliveShips() {
    return this.ships.filter(ship => !ship.isSunk());
  }

  /**
   * Randomly place a list of ships onto the board
   */
  autoPlaceShips(fleetConfig = DEFAULT_FLEET_CONFIG) {
    this.clear();
    const shipsToPlace = fleetConfig.map((cfg, idx) => new Ship(`ship-${idx}`, cfg.size, cfg.name));
    
    // Sort largest to smallest for higher placement success rate
    shipsToPlace.sort((a, b) => b.size - a.size);

    let maxRetries = 200;
    while (maxRetries > 0) {
      this.clear();
      let placedAll = true;

      for (const ship of shipsToPlace) {
        let placed = false;
        let attempts = 150;

        while (attempts > 0 && !placed) {
          const isVertical = Math.random() < 0.5;
          const maxX = isVertical ? this.size : this.size - ship.size;
          const maxY = isVertical ? this.size - ship.size : this.size;
          const rx = Math.floor(Math.random() * maxX);
          const ry = Math.floor(Math.random() * maxY);

          if (this.canPlaceShip(ship.size, rx, ry, isVertical)) {
            this.placeShip(ship, rx, ry, isVertical);
            placed = true;
          }
          attempts--;
        }

        if (!placed) {
          placedAll = false;
          break;
        }
      }

      if (placedAll) {
        return shipsToPlace;
      }
      maxRetries--;
    }

    throw new Error('Failed to auto-place ships after maximum retries');
  }
}

// Export for Node.js test environment or browser global
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    LETTERS,
    BOARD_SIZE,
    DEFAULT_FLEET_CONFIG,
    CLASSIC_FLEET_CONFIG,
    Ship,
    Board
  };
} else {
  window.BattleshipBoard = {
    LETTERS,
    BOARD_SIZE,
    DEFAULT_FLEET_CONFIG,
    CLASSIC_FLEET_CONFIG,
    Ship,
    Board
  };
}
