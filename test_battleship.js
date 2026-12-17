/**
 * Automated test suite for Battleship game core logic
 */
const { Board, Ship, LETTERS, DEFAULT_FLEET_CONFIG, CLASSIC_FLEET_CONFIG } = require('./js/board.js');
const { BattleshipAI } = require('./js/ai.js');

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    testsPassed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    testsFailed++;
  }
}

console.log('=== TEST SUITE: Battleship Core Logic ===\n');

// 1. Letters and Coordinate Formatting
console.log('Test 1: English Coordinate Formatting');
assert(LETTERS.length === 10, 'LETTERS array contains exactly 10 letters (A-J)');
assert(LETTERS[0] === 'A' && LETTERS[9] === 'J', 'First letter is A and last is J');
assert(Board.getCoordLabel(0, 0) === 'A1', '(0,0) converts to A1');
assert(Board.getCoordLabel(4, 3) === 'E4', '(4,3) converts to E4');
assert(Board.getCoordLabel(9, 9) === 'J10', '(9,9) converts to J10');

// 2. Default Fleet Composition (4 ships: 1x4, 1x3, 1x2, 1x1)
console.log('\nTest 2: Fleet Composition (1x4, 1x3, 1x2, 1x1)');
assert(DEFAULT_FLEET_CONFIG.length === 4, 'Default fleet has exactly 4 ships');
const sizes = DEFAULT_FLEET_CONFIG.map(s => s.size).sort((a, b) => b - a);
assert(JSON.stringify(sizes) === JSON.stringify([4, 3, 2, 1]), 'Sizes are [4, 3, 2, 1]');
const totalCells = sizes.reduce((a, b) => a + b, 0);
assert(totalCells === 10, 'Total cells occupied by ships is 10');

// 3. Placement validation and distance rules
console.log('\nTest 3: Ship Placement & Halo Buffer Rules');
const board = new Board(10);
const s4 = new Ship('s4', 4, 'Battleship');
assert(board.canPlaceShip(4, 0, 0, false), 'Can place 1x4 horizontally at (0, 0)');
assert(!board.canPlaceShip(4, 7, 0, false), 'Cannot place 1x4 starting at x=7 horizontally (overflows board)');
assert(!board.canPlaceShip(4, 0, 7, true), 'Cannot place 1x4 starting at y=7 vertically (overflows board)');

board.placeShip(s4, 0, 0, false); // Occupies (0,0), (1,0), (2,0), (3,0)
assert(board.ships.length === 1, 'Board has 1 placed ship');

// Try placing another ship touching diagonally or adjacently
const s2 = new Ship('s2', 2, 'Destroyer');
assert(!board.canPlaceShip(2, 0, 1, false), 'Cannot place touching directly below (0,1)');
assert(!board.canPlaceShip(2, 4, 1, false), 'Cannot place touching diagonally (4,1)');
assert(board.canPlaceShip(2, 0, 2, false), 'Can place with 1 cell clearance at y=2');

// 4. Attack, Hit, Sunk, and Auto-halo
console.log('\nTest 4: Attack, Damage, Sinking & Auto-Halo');
const testBoard = new Board(10);
const ship1 = new Ship('p1', 1, 'Patrol Boat');
testBoard.placeShip(ship1, 5, 5, false);

// Shoot water
const missRes = testBoard.receiveAttack(0, 0);
assert(missRes.status === 'miss', 'Shot at (0,0) is a miss');
assert(missRes.label === 'A1', 'Miss coordinates label is A1');

// Shoot already shot cell
const invalidRes = testBoard.receiveAttack(0, 0);
assert(invalidRes.status === 'invalid', 'Second shot at (0,0) is invalid');

// Shoot and sink 1x1 ship
const sinkRes = testBoard.receiveAttack(5, 5);
assert(sinkRes.status === 'sunk', 'Shot at (5,5) sinks the 1x1 ship');
assert(sinkRes.allSunk === true, 'All ships on board are sunk');
assert(sinkRes.haloCells.length === 8, 'All 8 surrounding halo cells are automatically marked as misses');

// Verify surrounding cells are indeed 'miss' in the grid
let allHaloMarked = true;
for (let dy = -1; dy <= 1; dy++) {
  for (let dx = -1; dx <= 1; dx++) {
    if (dx === 0 && dy === 0) continue;
    if (testBoard.grid[5 + dy][5 + dx].state !== 'miss') {
      allHaloMarked = false;
    }
  }
}
assert(allHaloMarked, 'Surrounding 8 cells are all set to "miss" state');

// 5. Auto-Placement Test (Run 50 times to ensure 100% reliability)
console.log('\nTest 5: Auto-placement Stress Test (50 iterations)');
let autoPlaceSuccess = true;
for (let i = 0; i < 50; i++) {
  const b = new Board(10);
  try {
    b.autoPlaceShips(DEFAULT_FLEET_CONFIG);
    if (b.ships.length !== 4) {
      autoPlaceSuccess = false;
      break;
    }
  } catch (err) {
    autoPlaceSuccess = false;
    break;
  }
}
assert(autoPlaceSuccess, 'Successfully auto-placed fleet 50/50 times with zero failures');

// 6. Battleship AI Simulation
console.log('\nTest 6: Battleship AI Full Game Simulation');
const playerB = new Board(10);
playerB.autoPlaceShips(DEFAULT_FLEET_CONFIG);
const ai = new BattleshipAI(10, 'hard');

let turns = 0;
while (!playerB.isAllSunk() && turns < 100) {
  const target = ai.getNextShot(playerB);
  assert(!ai.hasShot(target.x, target.y), `AI shot ${Board.getCoordLabel(target.x, target.y)} must not be duplicate`);
  const res = playerB.receiveAttack(target.x, target.y);
  ai.processAttackResult(res);
  turns++;
}
assert(playerB.isAllSunk(), `AI successfully sank all player ships in ${turns} turns`);

console.log(`\n========================================`);
console.log(`TEST SUMMARY: ${testsPassed} passed, ${testsFailed} failed`);
console.log(`========================================`);

if (testsFailed > 0) {
  process.exit(1);
}
