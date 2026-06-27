/**
 * Katamino App Coordinator
 * 
 * Sets up preset challenges, controls the visual solver loop,
 * renders the piece tray, handles canvas particle animations,
 * and coordinates interactions between the user, board, and sound.
 */

import { PENTOMINOES, generatePieceSVG } from './pieces.js';
import { KataminoBoard } from './board.js';
import { solveGenerator, checkGridFeasibility, checkParityFeasibility } from './solver.js';
import { audio } from './audio.js';

// Default ordering of pieces for official Pentas (3 to 12)
const PENTA_PIECE_ORDER = ['I', 'L', 'P', 'U', 'V', 'W', 'X', 'Y', 'Z', 'F', 'T', 'N'];

class KataminoApp {
  constructor() {
    this.board = null;
    
    // UI Settings
    this.currentPreset = 'penta-5'; // Default: Penta 5
    this.activePieces = new Set(PENTA_PIECE_ORDER.slice(0, 5));
    
    // Solver state
    this.solverInterval = null;
    this.isSolving = false;
    this.initialGridState = null; // Save state before solver starts for reversion
    
    // Solver speed mapping (delay in ms)
    this.solveSpeed = 50; // default medium speed
    
    this.init();
  }

  init() {
    // 1. Initialize Board
    const dimensions = this.getDimensionsForPreset(this.currentPreset);
    this.board = new KataminoBoard('board-container', {
      rows: dimensions.rows,
      cols: dimensions.cols,
      cellSize: dimensions.cellSize,
      onComplete: () => this.handleVictory(),
      onPiecePlaced: (id) => this.updateTrayState(id, true),
      onPieceRemoved: (id) => this.updateTrayState(id, false)
    });

    // 2. Build piece tray and checkbox toggles
    this.renderPieceTray();
    this.renderPieceSelectors();

    // 3. Setup UI event bindings
    this.bindEvents();
    this.updatePentaTitle();
  }

  getDimensionsForPreset(preset) {
    // Katamino boards are typically 5 high, with width matching the Penta count.
    // Except for the classic 6x10 rectangle.
    if (preset === '6x10') {
      return { rows: 6, cols: 10, cellSize: 45 };
    }
    
    // 'penta-N' -> 5 rows, N columns
    const pentaCount = parseInt(preset.split('-')[1]);
    
    // Adjust cell size slightly if board is extremely wide to fit screen
    let cellSize = 50;
    if (pentaCount > 10) cellSize = 45;
    
    return { rows: 5, cols: pentaCount, cellSize };
  }

  updatePentaTitle() {
    const titleEl = document.getElementById('penta-title');
    if (!titleEl) return;
    
    if (this.currentPreset === '6x10') {
      titleEl.innerText = 'Classic 6 × 10 Grid';
    } else {
      const num = this.currentPreset.split('-')[1];
      titleEl.innerText = `Penta ${num} (5 × ${num} Grid)`;
    }
  }

  renderPieceTray() {
    const tray = document.getElementById('piece-tray');
    if (!tray) return;
    tray.innerHTML = '';

    // Show pieces in the tray. If a piece is not in the active set, we hide it.
    Object.keys(PENTOMINOES).forEach(pieceId => {
      const piece = PENTOMINOES[pieceId];
      const isPlaced = this.board.placedPieces.has(pieceId);
      const isActive = this.activePieces.has(pieceId);

      const wrapper = document.createElement('div');
      wrapper.className = `tray-piece-wrapper ${isPlaced ? 'placed' : ''} ${isActive ? '' : 'disabled'}`;
      wrapper.dataset.pieceId = pieceId;

      // Piece label & rotation button wrapper
      const header = document.createElement('div');
      header.className = 'tray-piece-header';
      header.innerHTML = `<span class="piece-label" style="color: ${piece.color}">${pieceId}</span>`;

      // Draw original piece SVG
      const body = document.createElement('div');
      body.className = 'tray-piece-body';
      body.innerHTML = generatePieceSVG(pieceId, 0, 22); // Render a bit smaller for tray

      wrapper.appendChild(header);
      wrapper.appendChild(body);

      // Add drag start listener
      if (isActive && !isPlaced) {
        wrapper.setAttribute('draggable', 'true');
        wrapper.addEventListener('mousedown', (e) => this.board.startDrag(e, pieceId, false));
        wrapper.addEventListener('touchstart', (e) => this.board.startDrag(e, pieceId, false), { passive: false });
      }

      tray.appendChild(wrapper);
    });
  }

  renderPieceSelectors() {
    const container = document.getElementById('pieces-selection-list');
    if (!container) return;
    container.innerHTML = '';

    Object.keys(PENTOMINOES).forEach(id => {
      const piece = PENTOMINOES[id];
      const isChecked = this.activePieces.has(id);
      
      const label = document.createElement('label');
      label.className = `piece-toggle-btn ${isChecked ? 'active' : ''}`;
      label.style.setProperty('--piece-color', piece.color);
      label.innerHTML = `
        <input type="checkbox" data-piece-id="${id}" ${isChecked ? 'checked' : ''} />
        <span>${id}</span>
      `;

      // Change listener
      label.querySelector('input').addEventListener('change', (e) => {
        const checked = e.target.checked;
        if (checked) {
          this.activePieces.add(id);
          label.classList.add('active');
        } else {
          this.activePieces.delete(id);
          label.classList.remove('active');
          // If it was on board, remove it
          this.board.removePiece(id);
        }
        this.renderPieceTray();
        this.validatePentaConfiguration();
      });

      container.appendChild(label);
    });
  }

  validatePentaConfiguration() {
    const errorEl = document.getElementById('config-error-message');
    if (!errorEl) return;

    // Check if count of active pieces equals grid capacity (each piece covers 5 cells).
    const boardCapacity = this.board.rows * this.board.cols;
    const requiredPieces = boardCapacity / 5;
    const currentActive = this.activePieces.size;

    if (currentActive !== requiredPieces) {
      errorEl.innerText = `Warning: Grid requires exactly ${requiredPieces} pieces to solve (currently ${currentActive} active).`;
      errorEl.classList.add('visible');
    } else {
      errorEl.innerText = '';
      errorEl.classList.remove('visible');
    }
  }

  updateTrayState(pieceId, isPlaced) {
    const wrapper = document.querySelector(`.tray-piece-wrapper[data-piece-id="${pieceId}"]`);
    if (!wrapper) return;
    
    if (isPlaced) {
      wrapper.classList.add('placed');
      wrapper.removeAttribute('draggable');
    } else {
      wrapper.classList.remove('placed');
      wrapper.setAttribute('draggable', 'true');
    }
  }

  bindEvents() {
    // 1. Preset level selection
    const presetSelect = document.getElementById('preset-select');
    if (presetSelect) {
      presetSelect.addEventListener('change', (e) => {
        this.stopSolving();
        this.currentPreset = e.target.value;
        
        // Update active piece sets automatically based on preset
        if (this.currentPreset === '6x10') {
          this.activePieces = new Set(PENTA_PIECE_ORDER);
        } else {
          const count = parseInt(this.currentPreset.split('-')[1]);
          this.activePieces = new Set(PENTA_PIECE_ORDER.slice(0, count));
        }

        const dims = this.getDimensionsForPreset(this.currentPreset);
        this.board.setDimensions(dims.rows, dims.cols);
        
        this.renderPieceTray();
        this.renderPieceSelectors();
        this.updatePentaTitle();
        this.validatePentaConfiguration();
        this.clearVictory();
      });
    }

    // 2. Control Buttons
    const btnClear = document.getElementById('btn-clear');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        this.stopSolving();
        this.board.clear();
        this.renderPieceTray();
        this.clearVictory();
      });
    }

    const btnSolve = document.getElementById('btn-solve');
    if (btnSolve) {
      btnSolve.addEventListener('click', () => this.toggleSolve());
    }

    // 3. Solver speed slider
    const speedSlider = document.getElementById('solve-speed');
    if (speedSlider) {
      speedSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        // Map 1-100 to delay: 100 is fast (1ms), 1 is slow (300ms)
        this.solveSpeed = Math.max(1, Math.round(300 - (val / 100) * 299));
        
        // If solving visually, reset interval with new speed
        if (this.isSolving) {
          this.pauseInterval();
          this.runSolverLoop();
        }
      });
    }

    // 4. Mute Audio toggle
    const btnMute = document.getElementById('btn-mute');
    if (btnMute) {
      btnMute.addEventListener('click', () => {
        const muted = audio.toggleMute();
        btnMute.innerHTML = muted 
          ? `<svg class="icon" viewBox="0 0 24 24"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg> Muted`
          : `<svg class="icon" viewBox="0 0 24 24"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg> Sound`;
        btnMute.classList.toggle('muted', muted);
      });
    }

    // 5. Help modal toggles
    const btnHelp = document.getElementById('btn-help');
    const helpModal = document.getElementById('help-modal');
    const closeHelp = document.getElementById('close-help');

    if (btnHelp && helpModal && closeHelp) {
      btnHelp.addEventListener('click', () => helpModal.classList.add('visible'));
      closeHelp.addEventListener('click', () => helpModal.classList.remove('visible'));
      helpModal.addEventListener('click', (e) => {
        if (e.target === helpModal) helpModal.classList.remove('visible');
      });
    }
  }

  toggleSolve() {
    if (this.isSolving) {
      this.stopSolving();
      if (this.lastSolverGrid) {
        this.applyGridPlacements(this.lastSolverGrid);
      }
    } else {
      this.startSolving();
    }
  }

  restoreGridState(state) {
    this.board.clear();
    // Re-place all placed pieces using original locations
    this.savedPlacements.forEach((val, id) => {
      this.board.placePiece(id, val.r, val.c, val.rotation, val.flipped, true);
    });
  }

  startSolving() {
    const errorEl = document.getElementById('config-error-message');
    
    // Gather list of unused pieces from the active set
    const activeUnused = [];
    this.activePieces.forEach(id => {
      if (!this.board.placedPieces.has(id)) {
        activeUnused.push(id);
      }
    });

    // Check capacity alignment
    const boardCapacity = this.board.rows * this.board.cols;
    const requiredActive = boardCapacity / 5;

    if (this.activePieces.size !== requiredActive) {
      if (errorEl) {
        errorEl.innerText = `Error: Cannot solve. You need exactly ${requiredActive} active pieces selected in options!`;
        errorEl.classList.add('visible');
      }
      return;
    }

    // Check feasibility before solving to fail-fast on impossible initial placements
    const feasibility = checkGridFeasibility(this.board.getBoardState());
    if (!feasibility.solvable) {
      this.showStatusToast(`Impossible layout! Pocket of ${feasibility.size} cells is not divisible by 5.`, 4000);
      return;
    }

    if (!checkParityFeasibility(this.board.getBoardState(), activeUnused)) {
      this.showStatusToast(`Impossible layout! Checkerboard parity imbalance.`, 4000);
      return;
    }

    // Save grid and placements to restore if stopped
    this.initialGridState = this.board.getBoardState();
    this.savedPlacements = new Map();
    this.board.placedPieces.forEach((val, id) => {
      this.savedPlacements.set(id, { ...val });
    });
    this.lastSolverGrid = null;

    this.isSolving = true;
    const btnSolve = document.getElementById('btn-solve');
    if (btnSolve) {
      btnSolve.innerHTML = `<span class="spinner"></span> Stop Solver`;
      btnSolve.classList.add('btn-solving');
    }

    // Lock board dragging
    document.getElementById('board-container').classList.add('locked');

    // Create the solver generator.
    // Pass the current grid and the remaining pieces to place.
    // Yield every 1 step for visual effect.
    this.solverGen = solveGenerator(this.board.getBoardState(), activeUnused, {
      yieldInterval: 1,
      findAll: false
    });

    this.runSolverLoop();
  }

  pauseInterval() {
    if (this.solverInterval) {
      clearInterval(this.solverInterval);
      this.solverInterval = null;
    }
  }

  runSolverLoop() {
    this.pauseInterval();

    this.solverInterval = setInterval(() => {
      const next = this.solverGen.next();

      if (next.done) {
        this.stopSolving();
        
        // If finished and we did NOT find a solution, show alert
        const isSolved = this.checkGridFilled(this.board.grid);
        if (!isSolved) {
          this.restoreGridState(this.initialGridState);
          this.renderPieceTray();
          this.showStatusToast('No solution exists from this starting state!', 3000);
        }
        return;
      }

      const { grid, stats, isSolution } = next.value;
      this.lastSolverGrid = grid;

      // Update board cells visually
      this.updateBoardFromGrid(grid);
      audio.playTick();

      if (isSolution) {
        // We found a solution! Stop solving and apply the placements.
        this.stopSolving();
        this.applyGridPlacements(grid);
        this.board.checkCompletion(); // trigger victory chimes
      }
    }, this.solveSpeed);
  }

  checkGridFilled(grid) {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[0].length; c++) {
        if (grid[r][c] === null) return false;
      }
    }
    return true;
  }

  updateBoardFromGrid(grid) {
    // Render transient states during solving without full object recreation
    for (let r = 0; r < this.board.rows; r++) {
      for (let c = 0; c < this.board.cols; c++) {
        const cell = this.board.container.querySelector(`.grid-cell[data-row="${r}"][data-col="${c}"]`);
        if (!cell) continue;

        const pieceId = grid[r][c];
        if (pieceId) {
          const piece = PENTOMINOES[pieceId];
          cell.style.backgroundColor = piece.color;
          cell.style.boxShadow = `inset 0 0 10px rgba(0,0,0,0.5), 0 0 8px ${piece.color}66`;
          cell.style.borderColor = 'rgba(255,255,255,0.3)';
        } else {
          cell.style.removeProperty('background-color');
          cell.style.removeProperty('box-shadow');
          cell.style.removeProperty('border-color');
        }
      }
    }
  }

  applyGridPlacements(grid) {
    // Read final grid and set actual board pieces
    // To place pieces properly, we need to extract connected regions of the same color
    this.board.clear();
    const processed = new Set();

    for (let r = 0; r < this.board.rows; r++) {
      for (let c = 0; c < this.board.cols; c++) {
        const pieceId = grid[r][c];
        if (pieceId && !processed.has(pieceId)) {
          processed.add(pieceId);

          // Find coordinates of this piece in the grid
          const cells = [];
          for (let row = 0; row < this.board.rows; row++) {
            for (let col = 0; col < this.board.cols; col++) {
              if (grid[row][col] === pieceId) {
                cells.push([row, col]);
              }
            }
          }

          // Back-calculate rotation & flip to re-render board DOM elements
          // Find topmost-leftmost coordinates
          const minR = Math.min(...cells.map(p => p[0]));
          const minC = Math.min(...cells.map(p => p[1]));

          // Find the orientation matching these offsets
          const localCoords = cells.map(([row, col]) => [row - minR, col - minC]);
          const normKey = localCoords.sort((a,b) => a[0]!==b[0] ? a[0]-b[0] : a[1]-b[1]).map(p => `${p[0]},${p[1]}`).join(';');

          // Determine which matching rotation & flip matches this orientation
          const piece = PENTOMINOES[pieceId];
          let foundRot = 0;
          let foundFlip = false;
          let matched = false;

          for (const rotation of [0, 90, 180, 270]) {
            for (const flipped of [false, true]) {
              const testCoords = this.board.getTransformedCoords(piece.coords, rotation, flipped);
              const testKey = testCoords.map(p => `${p[0]},${p[1]}`).join(';');
              
              if (testKey === normKey) {
                foundRot = rotation;
                foundFlip = flipped;
                matched = true;
                break;
              }
            }
            if (matched) break;
          }

          this.board.placePiece(pieceId, minR, minC, foundRot, foundFlip, true);
        }
      }
    }

    this.renderPieceTray();
  }

  stopSolving() {
    this.isSolving = false;
    this.pauseInterval();

    const btnSolve = document.getElementById('btn-solve');
    if (btnSolve) {
      btnSolve.innerHTML = `<svg class="icon" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg> Solve Puzzle`;
      btnSolve.classList.remove('btn-solving');
    }

    // Unlock board
    document.getElementById('board-container').classList.remove('locked');

    // Clean background cells styling
    for (let r = 0; r < this.board.rows; r++) {
      for (let c = 0; c < this.board.cols; c++) {
        const cell = this.board.container.querySelector(`.grid-cell[data-row="${r}"][data-col="${c}"]`);
        if (cell) {
          cell.style.removeProperty('background-color');
          cell.style.removeProperty('box-shadow');
          cell.style.removeProperty('border-color');
        }
      }
    }
  }

  handleVictory() {
    // Show victory screens
    const victoryOverlay = document.getElementById('victory-overlay');
    if (victoryOverlay) {
      victoryOverlay.classList.add('visible');
    }
    
    // Launch fireworks / confetti inside canvas
    this.launchParticles();
  }

  clearVictory() {
    const victoryOverlay = document.getElementById('victory-overlay');
    if (victoryOverlay) {
      victoryOverlay.classList.remove('visible');
    }
  }

  launchParticles() {
    const canvas = document.getElementById('particle-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = [];
    const colors = ['#ff3366', '#00f2fe', '#4facfe', '#00ff87', '#fff700', '#f355ff'];

    for (let i = 0; i < 120; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 2 + 100,
        vx: (Math.random() - 0.5) * 15,
        vy: (Math.random() - 0.7) * 18 - 5,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        decay: Math.random() * 0.015 + 0.008
      });
    }

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;

      particles.forEach(p => {
        if (p.alpha > 0) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.25; // gravity
          p.vx *= 0.98; // friction
          p.alpha -= p.decay;

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.fill();
          ctx.restore();

          alive = true;
        }
      });

      if (alive) {
        requestAnimationFrame(animate);
      }
    }

    animate();
  }

  showStatusToast(message, duration = 3000) {
    const toast = document.createElement('div');
    toast.className = 'status-toast';
    toast.innerText = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('visible');
    }, 50);

    setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => toast.remove(), 500);
    }, duration);
  }
}

// Initialize Application once DOM loaded
window.addEventListener('DOMContentLoaded', () => {
  window.app = new KataminoApp();
});
