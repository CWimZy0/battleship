/**
 * Battleship Game - Main Game Controller
 */

class BattleshipGame {
  constructor() {
    this.audio = new window.SoundEngine();
    this.ui = new window.BattleshipUI();

    this.currentFleetConfig = window.BattleshipBoard.DEFAULT_FLEET_CONFIG;
    this.difficulty = 'hard';

    this.playerBoard = new window.BattleshipBoard.Board();
    this.enemyBoard = new window.BattleshipBoard.Board();
    this.ai = new window.BattleshipAI(10, this.difficulty);

    this.state = 'SETUP'; // 'SETUP' | 'PLAYER_TURN' | 'AI_TURN' | 'GAME_OVER'
    this.isVertical = false;
    this.selectedShip = null;

    // Statistics
    this.stats = {
      playerShots: 0,
      playerHits: 0,
      aiShots: 0,
      aiHits: 0,
      turns: 0
    };

    this.initDOM();
    this.bindEvents();
    this.resetToSetup();
  }

  initDOM() {
    this.turnIndicatorEl = document.getElementById('turn-indicator');
    this.statusMessageEl = document.getElementById('status-message');
    this.btnStart = document.getElementById('btn-start');
    this.btnAuto = document.getElementById('btn-auto');
    this.btnClear = document.getElementById('btn-clear');
    this.btnRotate = document.getElementById('btn-rotate');
    this.rotateIndicatorEl = document.getElementById('rotate-indicator');
    this.btnSound = document.getElementById('btn-sound');
    this.fleetSelect = document.getElementById('fleet-select');
    this.diffSelect = document.getElementById('diff-select');

    // Modals
    this.gameOverModal = document.getElementById('game-over-modal');
    this.btnRestart = document.getElementById('btn-restart');
    this.btnRules = document.getElementById('btn-rules');
    this.rulesModal = document.getElementById('rules-modal');
    this.btnCloseRules = document.getElementById('btn-close-rules');

    this.updateSoundButtonUI();
  }

  bindEvents() {
    // Sound toggle
    this.btnSound.addEventListener('click', () => {
      const isMuted = this.audio.toggleMute();
      this.updateSoundButtonUI();
      if (!isMuted) this.audio.playClick();
    });

    // Rotate button
    this.btnRotate.addEventListener('click', () => {
      this.toggleRotation();
    });

    // Custom rotation event (e.g. from right-click)
    document.addEventListener('toggle-rotation', () => {
      this.toggleRotation();
    });

    // Keyboard shortcut 'R' to rotate
    window.addEventListener('keydown', (e) => {
      if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
        this.toggleRotation();
      }
    });

    // Auto-place player ships
    this.btnAuto.addEventListener('click', () => {
      this.audio.playClick();
      this.autoPlacePlayerFleet();
    });

    // Clear player board
    this.btnClear.addEventListener('click', () => {
      this.audio.playClick();
      this.clearPlayerBoard();
    });

    // Start battle button
    this.btnStart.addEventListener('click', () => {
      this.audio.playClick();
      this.startBattle();
    });

    // Fleet mode change
    this.fleetSelect.addEventListener('change', (e) => {
      const mode = e.target.value;
      this.audio.playClick();
      if (mode === 'classic') {
        this.currentFleetConfig = window.BattleshipBoard.CLASSIC_FLEET_CONFIG;
      } else {
        this.currentFleetConfig = window.BattleshipBoard.DEFAULT_FLEET_CONFIG;
      }
      this.resetToSetup();
    });

    // Difficulty change
    this.diffSelect.addEventListener('change', (e) => {
      this.difficulty = e.target.value;
      this.ai.setDifficulty(this.difficulty);
      this.audio.playClick();
    });

    // Restart button in game over modal
    this.btnRestart.addEventListener('click', () => {
      this.audio.playClick();
      this.gameOverModal.classList.add('hidden');
      this.resetToSetup();
    });

    // Rules modal
    this.btnRules.addEventListener('click', () => {
      this.audio.playClick();
      this.rulesModal.classList.remove('hidden');
    });

    this.btnCloseRules.addEventListener('click', () => {
      this.audio.playClick();
      this.rulesModal.classList.add('hidden');
    });

    // Click outside modal to close
    window.addEventListener('click', (e) => {
      if (e.target === this.rulesModal) {
        this.rulesModal.classList.add('hidden');
      }
    });
  }

  updateSoundButtonUI() {
    if (this.audio.isMuted) {
      this.btnSound.innerHTML = '🔇 Звук: Выкл';
      this.btnSound.classList.add('muted');
    } else {
      this.btnSound.innerHTML = '🔊 Звук: Вкл';
      this.btnSound.classList.remove('muted');
    }
  }

  toggleRotation() {
    this.isVertical = !this.isVertical;
    this.ui.isVertical = this.isVertical;
    this.rotateIndicatorEl.textContent = this.isVertical ? 'Вертикально [ | ]' : 'Горизонтально [ — ]';
    this.audio.playClick();

    // Re-check hover if active
    if (this.selectedShip && this.ui.hoverX !== null) {
      this.ui.updatePlacementPreview(this.playerBoard, this.ui.hoverX, this.ui.hoverY, this.selectedShip.size, this.isVertical);
    }
  }

  resetToSetup() {
    this.state = 'SETUP';
    this.playerBoard.clear();
    this.enemyBoard.clear();
    this.ai.reset();

    this.selectedShip = null;
    this.ui.selectedShipData = null;

    this.stats = {
      playerShots: 0,
      playerHits: 0,
      aiShots: 0,
      aiHits: 0,
      turns: 0
    };

    this.ui.initBoards(
      (x, y) => this.handlePlayerBoardClick(x, y),
      (x, y) => this.handleEnemyBoardClick(x, y),
      (x, y) => this.handlePlayerBoardHover(x, y)
    );

    this.ui.clearLog();
    this.ui.addLog('system', `Режим: ${this.currentFleetConfig.length} кораблей. Расставьте ваш флот на поле.`);
    this.updateSetupUI();
  }

  updateSetupUI() {
    this.ui.renderPlayerBoard(this.playerBoard);
    this.ui.renderDock(this.currentFleetConfig, this.playerBoard.ships, (shipData) => {
      this.selectedShip = shipData;
    });

    const allPlaced = this.playerBoard.ships.length === this.currentFleetConfig.length;
    this.btnStart.disabled = !allPlaced;

    // Select first unplaced ship automatically
    if (!allPlaced && (!this.selectedShip || this.playerBoard.ships.some(s => s.id === this.selectedShip.id))) {
      const placedIds = new Set(this.playerBoard.ships.map(s => s.id));
      const nextUnplaced = this.currentFleetConfig.map((cfg, idx) => ({ id: `ship-${idx}`, size: cfg.size, name: cfg.name }))
        .find(s => !placedIds.has(s.id));
      if (nextUnplaced) {
        this.selectedShip = nextUnplaced;
        this.ui.selectedShipData = nextUnplaced;
        this.ui.updateDockSelection();
      }
    }

    if (allPlaced) {
      this.setStatusMessage('Флот укомплектован! Нажмите «В бой!», чтобы начать сражение.');
      this.turnIndicatorEl.textContent = 'Флот готов к бою!';
      this.turnIndicatorEl.className = 'turn-badge ready';
    } else {
      this.setStatusMessage(`Расставьте корабли (${this.playerBoard.ships.length}/${this.currentFleetConfig.length}). Используйте кнопку или 'R' для поворота.`);
      this.turnIndicatorEl.textContent = 'Фаза расстановки';
      this.turnIndicatorEl.className = 'turn-badge setup';
    }

    // Toggle panels visibility
    document.getElementById('setup-controls').classList.remove('hidden');
    document.getElementById('battle-status-panel').classList.add('hidden');
  }

  handlePlayerBoardHover(x, y) {
    this.ui.hoverX = x;
    this.ui.hoverY = y;
    if (this.state !== 'SETUP' || !this.selectedShip) {
      this.ui.updatePlacementPreview(this.playerBoard, null, null, null, this.isVertical);
      return;
    }
    this.ui.updatePlacementPreview(this.playerBoard, x, y, this.selectedShip.size, this.isVertical);
  }

  handlePlayerBoardClick(x, y) {
    if (this.state !== 'SETUP') return;

    // If cell already has a placed ship, pick it up (remove from board so user can move it)
    const existingCell = this.playerBoard.grid[y][x];
    if (existingCell.ship) {
      const ship = existingCell.ship;
      this.playerBoard.removeShip(ship.id);
      this.selectedShip = { id: ship.id, size: ship.size, name: ship.name };
      this.ui.selectedShipData = this.selectedShip;
      this.audio.playClick();
      this.updateSetupUI();
      this.handlePlayerBoardHover(x, y);
      return;
    }

    // Otherwise place currently selected ship
    if (!this.selectedShip) return;

    const shipInstance = new window.BattleshipBoard.Ship(
      this.selectedShip.id,
      this.selectedShip.size,
      this.selectedShip.name
    );

    const placed = this.playerBoard.placeShip(shipInstance, x, y, this.isVertical);
    if (placed) {
      this.audio.playShot();
      this.updateSetupUI();
      this.handlePlayerBoardHover(x, y);
    } else {
      this.audio.playMiss();
      this.ui.showFloatingText(this.ui.playerBoardEl, x, y, 'Нельзя!', 'error');
    }
  }

  autoPlacePlayerFleet() {
    this.playerBoard.autoPlaceShips(this.currentFleetConfig);
    this.selectedShip = null;
    this.ui.selectedShipData = null;
    this.updateSetupUI();
    this.ui.showFloatingText(this.ui.playerBoardEl, 4, 4, 'Флот расставлен!', 'info');
  }

  clearPlayerBoard() {
    this.playerBoard.clear();
    this.selectedShip = null;
    this.ui.selectedShipData = null;
    this.updateSetupUI();
  }

  startBattle() {
    if (this.playerBoard.ships.length !== this.currentFleetConfig.length) return;

    // Auto-place enemy ships
    this.enemyBoard.autoPlaceShips(this.currentFleetConfig);

    this.state = 'PLAYER_TURN';

    // Hide setup panel, show battle panels
    document.getElementById('setup-controls').classList.add('hidden');
    document.getElementById('battle-status-panel').classList.remove('hidden');

    this.ui.renderPlayerBoard(this.playerBoard);
    this.ui.renderEnemyBoard(this.enemyBoard);
    this.ui.renderFleetStatus(this.ui.playerFleetStatusEl, this.playerBoard.ships);
    this.ui.renderFleetStatus(this.ui.enemyFleetStatusEl, this.enemyBoard.ships, true);

    this.setTurnIndicator('PLAYER');
    this.setStatusMessage('Бой начался! Выберите клетку на поле противника для залпа.');
    this.ui.addLog('system', '=== НАЧАЛО БОЯ ===');
  }

  handleEnemyBoardClick(x, y) {
    if (this.state !== 'PLAYER_TURN') return;

    const cell = this.enemyBoard.grid[y][x];
    if (cell.state !== 'empty') {
      return; // Already shot
    }

    this.stats.playerShots++;
    this.stats.turns++;

    // Fire shot
    const result = this.enemyBoard.receiveAttack(x, y);
    if (result.status === 'invalid') return;

    this.ui.renderEnemyBoard(this.enemyBoard);
    this.ui.renderFleetStatus(this.ui.enemyFleetStatusEl, this.enemyBoard.ships, true);

    if (result.status === 'miss') {
      this.audio.playMiss();
      this.ui.showFloatingText(this.ui.enemyBoardEl, x, y, 'Мимо!', 'miss');
      this.ui.addLog('player', `Выстрел по [${result.label}]: Промах.`);
      this.setTurnIndicator('AI');
      this.setStatusMessage('Промах! Ход переходит к противнику...');
      this.state = 'AI_TURN';
      setTimeout(() => this.executeAITurn(), 700);
    } else if (result.status === 'hit') {
      this.stats.playerHits++;
      this.audio.playHit();
      this.ui.showFloatingText(this.ui.enemyBoardEl, x, y, 'Ранил!', 'hit');
      this.ui.addLog('player', `Выстрел по [${result.label}]: ПОПАДАНИЕ! Повторный выстрел.`);
      this.setStatusMessage('Точное попадание! Стреляйте снова!');
      // Player shoots again!
    } else if (result.status === 'sunk') {
      this.stats.playerHits++;
      this.audio.playSunk();
      this.ui.showFloatingText(this.ui.enemyBoardEl, x, y, 'УБИТ!', 'sunk');
      this.ui.addLog('player', `Выстрел по [${result.label}]: ПОТОПЛЕН ${result.ship.name}!`);

      if (result.allSunk) {
        this.handleGameOver(true);
      } else {
        this.setStatusMessage(`Вражеский ${result.ship.name} уничтожен! Ваш повторный ход.`);
        // Player shoots again!
      }
    }
  }

  executeAITurn() {
    if (this.state !== 'AI_TURN') return;

    const target = this.ai.getNextShot(this.playerBoard);
    this.stats.aiShots++;

    const result = this.playerBoard.receiveAttack(target.x, target.y);
    this.ai.processAttackResult(result);

    this.ui.renderPlayerBoard(this.playerBoard);
    this.ui.renderFleetStatus(this.ui.playerFleetStatusEl, this.playerBoard.ships);

    if (result.status === 'miss') {
      this.audio.playMiss();
      this.ui.showFloatingText(this.ui.playerBoardEl, target.x, target.y, 'Мимо', 'miss');
      this.ui.addLog('enemy', `Противник выстрелил по [${result.label}]: Промах.`);
      this.state = 'PLAYER_TURN';
      this.setTurnIndicator('PLAYER');
      this.setStatusMessage('Противник промахнулся! Ваш ход.');
    } else if (result.status === 'hit') {
      this.stats.aiHits++;
      this.audio.playHit();
      this.ui.showFloatingText(this.ui.playerBoardEl, target.x, target.y, 'Ранил!', 'hit');
      this.ui.addLog('enemy', `Противник выстрелил по [${result.label}]: РАНЕНИЕ нашего корабля!`);
      this.setStatusMessage('Противник попал в наш корабль и стреляет снова!');
      // AI shoots again!
      setTimeout(() => this.executeAITurn(), 800);
    } else if (result.status === 'sunk') {
      this.stats.aiHits++;
      this.audio.playSunk();
      this.ui.showFloatingText(this.ui.playerBoardEl, target.x, target.y, 'ПОТОПЛЕН!', 'sunk');
      this.ui.addLog('enemy', `Противник потопил наш ${result.ship.name}!`);

      if (result.allSunk) {
        this.handleGameOver(false);
      } else {
        this.setStatusMessage(`Наш ${result.ship.name} потоплен! Противник продолжает атаку.`);
        // AI shoots again!
        setTimeout(() => this.executeAITurn(), 800);
      }
    }
  }

  setTurnIndicator(turn) {
    if (turn === 'PLAYER') {
      this.turnIndicatorEl.textContent = 'ВАШ ХОД (Залп по врагу)';
      this.turnIndicatorEl.className = 'turn-badge player';
      this.ui.enemyBoardEl.classList.remove('disabled');
    } else {
      this.turnIndicatorEl.textContent = 'ХОД ПРОТИВНИКА...';
      this.turnIndicatorEl.className = 'turn-badge ai';
      this.ui.enemyBoardEl.classList.add('disabled');
    }
  }

  setStatusMessage(msg) {
    this.statusMessageEl.textContent = msg;
  }

  handleGameOver(isPlayerWinner) {
    this.state = 'GAME_OVER';

    const playerAcc = this.stats.playerShots > 0
      ? Math.round((this.stats.playerHits / this.stats.playerShots) * 100)
      : 0;
    const aiAcc = this.stats.aiShots > 0
      ? Math.round((this.stats.aiHits / this.stats.aiShots) * 100)
      : 0;

    const modalTitle = document.getElementById('modal-title');
    const modalSubtitle = document.getElementById('modal-subtitle');
    const statsContainer = document.getElementById('modal-stats');

    if (isPlayerWinner) {
      this.audio.playVictory();
      modalTitle.textContent = '🏆 ПОБЕДА!';
      modalTitle.className = 'modal-title victory';
      modalSubtitle.textContent = 'Вы разгромили вражеский флот и завоевали господство на море!';
      this.ui.addLog('system', '=== ПОБЕДА ИГРОКА ===');
    } else {
      this.audio.playDefeat();
      modalTitle.textContent = '💥 ПОРАЖЕНИЕ!';
      modalTitle.className = 'modal-title defeat';
      modalSubtitle.textContent = 'Ваш флот потоплен. Противник одержал победу в этом сражении.';
      this.ui.addLog('system', '=== ПОРАЖЕНИЕ ИГРОКА ===');
    }

    statsContainer.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Ваша точность</div>
        <div class="stat-value">${playerAcc}%</div>
        <div class="stat-sub">${this.stats.playerHits} из ${this.stats.playerShots} выстрелов</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Точность ИИ</div>
        <div class="stat-value">${aiAcc}%</div>
        <div class="stat-sub">${this.stats.aiHits} из ${this.stats.aiShots} выстрелов</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Всего выстрелов</div>
        <div class="stat-value">${this.stats.turns}</div>
        <div class="stat-sub">длительность боя</div>
      </div>
    `;

    this.gameOverModal.classList.remove('hidden');
  }
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', () => {
  window.game = new BattleshipGame();
});
