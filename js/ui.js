/**
 * Battleship Game - UI Controller
 * Manages grid rendering, drag & drop, hover highlights, animations, and status.
 */

class BattleshipUI {
  constructor() {
    this.playerBoardEl = document.getElementById('player-board');
    this.enemyBoardEl = document.getElementById('enemy-board');
    this.dockEl = document.getElementById('ships-dock');
    this.logEl = document.getElementById('battle-log');
    this.playerFleetStatusEl = document.getElementById('player-fleet-status');
    this.enemyFleetStatusEl = document.getElementById('enemy-fleet-status');

    this.selectedShipData = null;
    this.isVertical = false;

    // Hover coordinates
    this.hoverX = null;
    this.hoverY = null;
  }

  /**
   * Initializes both 10x10 boards with header coordinates
   */
  initBoards(onPlayerCellClick, onEnemyCellClick, onPlayerCellHover) {
    this.renderBoardGrid(this.playerBoardEl, 'player', onPlayerCellClick, onPlayerCellHover);
    this.renderBoardGrid(this.enemyBoardEl, 'enemy', onEnemyCellClick, null);
  }

  renderBoardGrid(containerEl, boardType, onCellClick, onCellHover) {
    containerEl.innerHTML = '';

    // Corner cell (empty)
    const corner = document.createElement('div');
    corner.className = 'grid-header corner';
    containerEl.appendChild(corner);

    // Column headers (A - J)
    const letters = window.BattleshipBoard.LETTERS;
    for (let x = 0; x < 10; x++) {
      const colHeader = document.createElement('div');
      colHeader.className = 'grid-header col-header';
      colHeader.textContent = letters[x];
      containerEl.appendChild(colHeader);
    }

    // Rows (1 - 10) with row header and 10 cells
    for (let y = 0; y < 10; y++) {
      // Row header
      const rowHeader = document.createElement('div');
      rowHeader.className = 'grid-header row-header';
      rowHeader.textContent = y + 1;
      containerEl.appendChild(rowHeader);

      // Cells
      for (let x = 0; x < 10; x++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.x = x;
        cell.dataset.y = y;
        cell.dataset.board = boardType;

        if (onCellClick) {
          cell.addEventListener('click', () => onCellClick(x, y));
        }

        if (onCellHover) {
          cell.addEventListener('mouseenter', () => onCellHover(x, y));
          cell.addEventListener('mouseleave', () => onCellHover(null, null));
        }

        // Prevent context menu to allow right-click rotation
        cell.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (boardType === 'player') {
            document.dispatchEvent(new CustomEvent('toggle-rotation'));
          }
        });

        // HTML5 drag and drop targets for player board
        if (boardType === 'player') {
          cell.addEventListener('dragover', (e) => {
            e.preventDefault();
            onCellHover(x, y);
          });
          cell.addEventListener('drop', (e) => {
            e.preventDefault();
            if (this.selectedShipData) {
              onCellClick(x, y);
            }
          });
        }

        containerEl.appendChild(cell);
      }
    }
  }

  /**
   * Renders the dock with ships waiting to be placed
   */
  renderDock(fleetConfig, placedShips, onSelectShip) {
    this.dockEl.innerHTML = '';
    const placedIds = new Set(placedShips.map(s => s.id));

    fleetConfig.forEach((cfg, idx) => {
      const shipId = `ship-${idx}`;
      const isPlaced = placedIds.has(shipId);

      const shipCard = document.createElement('div');
      shipCard.className = `dock-ship-card ${isPlaced ? 'placed' : ''} ${this.selectedShipData && this.selectedShipData.id === shipId ? 'selected' : ''}`;
      shipCard.dataset.id = shipId;
      shipCard.dataset.size = cfg.size;
      shipCard.draggable = !isPlaced;

      shipCard.innerHTML = `
        <div class="dock-ship-info">
          <span class="dock-ship-name">${cfg.name}</span>
          <span class="dock-ship-dim">1x${cfg.size}</span>
        </div>
        <div class="dock-ship-preview size-${cfg.size}">
          ${Array(cfg.size).fill('<div class="deck-block"></div>').join('')}
        </div>
      `;

      if (!isPlaced) {
        shipCard.addEventListener('click', () => {
          this.selectedShipData = { id: shipId, size: cfg.size, name: cfg.name };
          this.updateDockSelection();
          if (onSelectShip) onSelectShip(this.selectedShipData);
        });

        shipCard.addEventListener('dragstart', (e) => {
          this.selectedShipData = { id: shipId, size: cfg.size, name: cfg.name };
          this.updateDockSelection();
          if (onSelectShip) onSelectShip(this.selectedShipData);
          e.dataTransfer.setData('text/plain', shipId);
        });
      }

      this.dockEl.appendChild(shipCard);
    });
  }

  updateDockSelection() {
    const cards = this.dockEl.querySelectorAll('.dock-ship-card');
    cards.forEach(card => {
      if (this.selectedShipData && card.dataset.id === this.selectedShipData.id) {
        card.classList.add('selected');
      } else {
        card.classList.remove('selected');
      }
    });
  }

  /**
   * Renders the player board cells state (ships, hits, misses, halos)
   */
  renderPlayerBoard(board) {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const cellEl = this.getCellEl(this.playerBoardEl, x, y);
        if (!cellEl) continue;

        const cellData = board.grid[y][x];
        cellEl.className = 'cell';

        if (cellData.ship) {
          cellEl.classList.add('has-ship');
          if (cellData.ship.isSunk()) {
            cellEl.classList.add('sunk');
          }
        }

        if (cellData.state === 'miss') {
          cellEl.classList.add('miss');
        } else if (cellData.state === 'hit') {
          cellEl.classList.add('hit');
        }
      }
    }
  }

  /**
   * Renders the enemy board cells state (fog of war: only hits, misses, sunk)
   */
  renderEnemyBoard(board) {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const cellEl = this.getCellEl(this.enemyBoardEl, x, y);
        if (!cellEl) continue;

        const cellData = board.grid[y][x];
        cellEl.className = 'cell';

        if (cellData.state === 'miss') {
          cellEl.classList.add('miss');
        } else if (cellData.state === 'hit') {
          cellEl.classList.add('hit');
          if (cellData.ship && cellData.ship.isSunk()) {
            cellEl.classList.add('sunk');
          }
        }
      }
    }
  }

  /**
   * Updates placement hover preview highlighting cells on player board
   */
  updatePlacementPreview(board, startX, startY, size, isVertical) {
    // Clear previous hover classes
    const cells = this.playerBoardEl.querySelectorAll('.cell');
    cells.forEach(c => {
      c.classList.remove('hover-valid', 'hover-invalid');
    });

    if (startX === null || startY === null || !size) return;

    const isValid = board.canPlaceShip(size, startX, startY, isVertical);
    const cls = isValid ? 'hover-valid' : 'hover-invalid';

    for (let i = 0; i < size; i++) {
      const cx = isVertical ? startX : startX + i;
      const cy = isVertical ? startY + i : startY;

      if (cx >= 0 && cx < 10 && cy >= 0 && cy < 10) {
        const cellEl = this.getCellEl(this.playerBoardEl, cx, cy);
        if (cellEl) cellEl.classList.add(cls);
      }
    }
  }

  /**
   * Renders fleet status cards (health of each ship)
   */
  renderFleetStatus(containerEl, ships, isEnemy = false) {
    containerEl.innerHTML = '';
    ships.forEach(ship => {
      const isSunk = ship.isSunk();
      const hitsCount = ship.hits ? ship.hits.length : 0;

      const card = document.createElement('div');
      card.className = `status-ship-item ${isSunk ? 'sunk' : ''}`;

      let blocksHtml = '';
      for (let i = 0; i < ship.size; i++) {
        const isHit = i < hitsCount;
        blocksHtml += `<div class="status-block ${isHit ? 'hit' : ''}"></div>`;
      }

      card.innerHTML = `
        <div class="status-ship-header">
          <span class="status-ship-name">${ship.name}</span>
          <span class="status-ship-badge">${isSunk ? 'ПОТОПЛЕН' : 'В СТРОЮ'}</span>
        </div>
        <div class="status-ship-decks">
          ${blocksHtml}
        </div>
      `;

      containerEl.appendChild(card);
    });
  }

  /**
   * Appends an event to the battle log
   */
  addLog(type, message) {
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    entry.innerHTML = `<span class="log-time">[${time}]</span> <span class="log-msg">${message}</span>`;
    this.logEl.prepend(entry);
  }

  clearLog() {
    this.logEl.innerHTML = '';
  }

  /**
   * Displays temporary floating text over a board cell
   */
  showFloatingText(boardEl, x, y, text, type) {
    const cellEl = this.getCellEl(boardEl, x, y);
    if (!cellEl) return;

    const floatEl = document.createElement('div');
    floatEl.className = `floating-feedback ${type}`;
    floatEl.textContent = text;
    cellEl.appendChild(floatEl);

    setTimeout(() => {
      if (floatEl.parentNode) {
        floatEl.parentNode.removeChild(floatEl);
      }
    }, 1200);
  }

  getCellEl(boardEl, x, y) {
    return boardEl.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
  }
}

window.BattleshipUI = BattleshipUI;
