/**
 * Katamino Board Manager
 * 
 * Manages the puzzle grid, drag-and-drop interactions (mouse & touch),
 * visual snapping previews, collision detection, and rotation/flipping logic.
 */

import { PENTOMINOES, normalize } from './pieces.js';
import { audio } from './audio.js';

export class KataminoBoard {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.rows = options.rows || 6;
    this.cols = options.cols || 10;
    this.cellSize = options.cellSize || 45;
    
    // Grid representation: rows x cols containing null or pieceId
    this.grid = Array(this.rows).fill(null).map(() => Array(this.cols).fill(null));
    
    // Map of placed pieces: pieceId -> { rotation, flipped, r, c, coords }
    this.placedPieces = new Map();
    
    // Active dragging state
    this.draggedPiece = null; // { id, rotation, flipped, element, startX, startY, offsetX, offsetY, isFromBoard, originalPos }
    
    // Callbacks
    this.onComplete = options.onComplete || (() => {});
    this.onPiecePlaced = options.onPiecePlaced || (() => {});
    this.onPieceRemoved = options.onPieceRemoved || (() => {});
    
    this.initBoard();
    this.setupGlobalListeners();
  }

  setDimensions(rows, cols) {
    this.rows = rows;
    this.cols = cols;
    this.clear();
    this.initBoard();
  }

  initBoard() {
    this.container.innerHTML = '';
    this.container.style.gridTemplateRows = `repeat(${this.rows}, ${this.cellSize}px)`;
    this.container.style.gridTemplateColumns = `repeat(${this.cols}, ${this.cellSize}px)`;
    this.container.style.width = `${this.cols * this.cellSize}px`;
    this.container.style.height = `${this.rows * this.cellSize}px`;

    // Create background cell divs for visual grid
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        cell.dataset.row = r;
        cell.dataset.col = c;
        this.container.appendChild(cell);
      }
    }
  }

  clear() {
    this.grid = Array(this.rows).fill(null).map(() => Array(this.cols).fill(null));
    this.placedPieces.clear();
    
    // Remove all piece elements from board container
    const pieceElems = this.container.querySelectorAll('.board-piece-wrapper');
    pieceElems.forEach(el => el.remove());
    
    this.clearSnapPreview();
  }

  getBoardState() {
    return this.grid.map(row => [...row]);
  }

  /**
   * Applies rotation (0, 90, 180, 270) and flipping to original coords
   * and returns normalized coordinates.
   */
  getTransformedCoords(coords, rotation, flipped) {
    let pts = coords.map(([r, c]) => [r, c]);

    // Apply flip (horizontal mirror)
    if (flipped) {
      pts = pts.map(([r, c]) => [r, -c]);
    }

    // Apply rotation
    const rotCount = (rotation / 90) % 4;
    for (let i = 0; i < rotCount; i++) {
      pts = pts.map(([r, c]) => [c, -r]);
    }

    return normalize(pts);
  }

  /**
   * Tries to place a piece on the board.
   * Returns true if successful, false otherwise.
   */
  placePiece(pieceId, r, c, rotation, flipped, silent = false) {
    const piece = PENTOMINOES[pieceId];
    if (!piece) return false;

    const coords = this.getTransformedCoords(piece.coords, rotation, flipped);

    // Validate placement
    for (const [pr, pc] of coords) {
      const br = r + pr;
      const bc = c + pc;

      // Check bounds
      if (br < 0 || br >= this.rows || bc < 0 || bc >= this.cols) return false;
      // Check collision (exclude if it's currently occupied by the SAME piece we're re-placing)
      if (this.grid[br][bc] !== null && this.grid[br][bc] !== pieceId) return false;
    }

    // Remove old placement if exists
    this.removePiece(pieceId, true);

    // Place on grid
    for (const [pr, pc] of coords) {
      this.grid[r + pr][c + pc] = pieceId;
    }

    this.placedPieces.set(pieceId, { r, c, rotation, flipped, coords });

    // Render piece element on the board
    this.renderPieceOnBoard(pieceId, r, c, rotation, flipped);

    if (!silent) {
      audio.playPlace();
      this.onPiecePlaced(pieceId);
      this.checkCompletion();
    }

    return true;
  }

  /**
   * Removes a piece from the board.
   */
  removePiece(pieceId, silent = false) {
    const placement = this.placedPieces.get(pieceId);
    if (!placement) return false;

    // Clear from grid
    for (const [pr, pc] of placement.coords) {
      const br = placement.r + pr;
      const bc = placement.c + pc;
      if (br >= 0 && br < this.rows && bc >= 0 && bc < this.cols) {
        if (this.grid[br][bc] === pieceId) {
          this.grid[br][bc] = null;
        }
      }
    }

    this.placedPieces.delete(pieceId);

    // Remove element
    const el = this.container.querySelector(`.board-piece-wrapper[data-piece-id="${pieceId}"]`);
    if (el) el.remove();

    if (!silent) {
      audio.playClick();
      this.onPieceRemoved(pieceId);
    }

    return true;
  }

  getVisualTranslation(coords, rotation, flipped) {
    const maxR = Math.max(...coords.map(p => p[0]));
    const maxC = Math.max(...coords.map(p => p[1]));
    const w = (maxC + 1) * this.cellSize;
    const h = (maxR + 1) * this.cellSize;

    const corners = [
      [0, 0],
      [w, 0],
      [0, h],
      [w, h]
    ];

    let minX = Infinity;
    let minY = Infinity;

    const rad = (rotation * Math.PI) / 180;
    const cos = Math.round(Math.cos(rad));
    const sin = Math.round(Math.sin(rad));

    corners.forEach(([x, y]) => {
      const x1 = flipped ? -x : x;
      const y1 = y;

      const x2 = x1 * cos - y1 * sin;
      const y2 = x1 * sin + y1 * cos;

      if (x2 < minX) minX = x2;
      if (y2 < minY) minY = y2;
    });

    return {
      tx: -minX,
      ty: -minY,
      w,
      h
    };
  }

  /**
   * Renders a placed piece inside the board container absolute-positioned.
   */
  renderPieceOnBoard(pieceId, r, c, rotation, flipped) {
    const piece = PENTOMINOES[pieceId];
    // Remove duplicate if exists
    const existing = this.container.querySelector(`.board-piece-wrapper[data-piece-id="${pieceId}"]`);
    if (existing) existing.remove();

    const wrapper = document.createElement('div');
    wrapper.className = 'board-piece-wrapper';
    wrapper.dataset.pieceId = pieceId;
    wrapper.style.left = `${c * this.cellSize}px`;
    wrapper.style.top = `${r * this.cellSize}px`;

    // Render original unrotated piece SVG inside
    wrapper.innerHTML = this.createPieceHTML(pieceId);
    
    // Apply transform to the SVG container to match visual orientation
    const svgEl = wrapper.querySelector('svg');
    svgEl.style.transformOrigin = '0 0';
    
    // Calculate visually correct transform
    // Flipping mirrors it horizontally, rotations spin it.
    let transformStr = `rotate(${rotation}deg) scaleX(${flipped ? -1 : 1})`;
    
    const { tx, ty, w, h } = this.getVisualTranslation(piece.coords, rotation, flipped);

    svgEl.style.transform = `translate(${tx}px, ${ty}px) ${transformStr}`;
    svgEl.style.width = `${w}px`;
    svgEl.style.height = `${h}px`;

    // Make placed pieces draggable from board
    wrapper.addEventListener('mousedown', (e) => this.startDrag(e, pieceId, true));
    wrapper.addEventListener('touchstart', (e) => this.startDrag(e, pieceId, true), { passive: false });

    this.container.appendChild(wrapper);
  }

  createPieceHTML(pieceId) {
    const piece = PENTOMINOES[pieceId];
    const maxR = Math.max(...piece.coords.map(p => p[0])) + 1;
    const maxC = Math.max(...piece.coords.map(p => p[1])) + 1;
    const width = maxC * this.cellSize;
    const height = maxR * this.cellSize;

    const coordSet = new Set(piece.coords.map(([r, c]) => `${r},${c}`));

    let content = '';
    
    // 1. Draw inner fills
    piece.coords.forEach(([pr, pc]) => {
      const x = pc * this.cellSize;
      const y = pr * this.cellSize;
      content += `
        <rect 
          x="${x}" 
          y="${y}" 
          width="${this.cellSize}" 
          height="${this.cellSize}" 
          fill="${piece.color}"
          stroke="${piece.color}"
          stroke-width="1"
        />`;
    });

    // 2. Draw outer boundary lines
    piece.coords.forEach(([pr, pc]) => {
      const x = pc * this.cellSize;
      const y = pr * this.cellSize;
      const S = this.cellSize;

      // Top
      if (!coordSet.has(`${pr - 1},${pc}`)) {
        content += `<line x1="${x}" y1="${y}" x2="${x + S}" y2="${y}" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />`;
      }
      // Bottom
      if (!coordSet.has(`${pr + 1},${pc}`)) {
        content += `<line x1="${x}" y1="${y + S}" x2="${x + S}" y2="${y + S}" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />`;
      }
      // Left
      if (!coordSet.has(`${pr},${pc - 1}`)) {
        content += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + S}" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />`;
      }
      // Right
      if (!coordSet.has(`${pr},${pc + 1}`)) {
        content += `<line x1="${x + S}" y1="${y}" x2="${x + S}" y2="${y + S}" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />`;
      }
    });

    return `
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 0 5px ${piece.color}cc);">
        ${content}
      </svg>
    `;
  }

  /**
   * Initiates dragging of a piece (either from the tray or board).
   */
  startDrag(e, pieceId, isFromBoard = false) {
    e.preventDefault();
    audio.playClick();

    if (this.draggedPiece) return;

    let placement = { rotation: 0, flipped: false, r: 0, c: 0 };
    if (isFromBoard) {
      placement = this.placedPieces.get(pieceId);
      // Remove temporarily from grid to avoid self-collision while dragging
      this.removePiece(pieceId, true);
    }

    const piece = PENTOMINOES[pieceId];
    const dragEl = document.createElement('div');
    dragEl.className = 'dragging-piece';
    dragEl.style.position = 'fixed';
    dragEl.style.pointerEvents = 'none';
    dragEl.style.zIndex = '1000';
    
    // Render original piece SVG inside
    dragEl.innerHTML = this.createPieceHTML(pieceId);
    
    const svgEl = dragEl.querySelector('svg');
    svgEl.style.transformOrigin = '0 0';

    document.body.appendChild(dragEl);

    const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;

    this.draggedPiece = {
      id: pieceId,
      rotation: placement.rotation,
      flipped: placement.flipped,
      element: dragEl,
      svgElement: svgEl,
      isFromBoard,
      originalPos: isFromBoard ? { r: placement.r, c: placement.c } : null,
      offsetX: this.cellSize / 2, // Grab from center of first block
      offsetY: this.cellSize / 2
    };

    this.updateDragElementTransform();
    this.moveDrag(clientX, clientY);

    // Fire callback
    if (isFromBoard) {
      this.onPieceRemoved(pieceId);
    }
  }

  updateDragElementTransform() {
    if (!this.draggedPiece) return;
    const { rotation, flipped, id, svgElement } = this.draggedPiece;
    const piece = PENTOMINOES[id];

    const { tx, ty } = this.getVisualTranslation(piece.coords, rotation, flipped);

    svgElement.style.transform = `translate(${tx}px, ${ty}px) rotate(${rotation}deg) scaleX(${flipped ? -1 : 1})`;
  }

  moveDrag(clientX, clientY) {
    if (!this.draggedPiece) return;

    this.draggedPiece.element.style.left = `${clientX - this.draggedPiece.offsetX}px`;
    this.draggedPiece.element.style.top = `${clientY - this.draggedPiece.offsetY}px`;

    // Compute preview coordinate snapping
    const boardRect = this.container.getBoundingClientRect();
    const relativeX = clientX - boardRect.left;
    const relativeY = clientY - boardRect.top;

    const snapC = Math.round((relativeX - this.draggedPiece.offsetX) / this.cellSize);
    const snapR = Math.round((relativeY - this.draggedPiece.offsetY) / this.cellSize);

    this.showSnapPreview(snapR, snapC);
  }

  showSnapPreview(r, c) {
    this.clearSnapPreview();
    if (!this.draggedPiece) return;

    const pieceId = this.draggedPiece.id;
    const piece = PENTOMINOES[pieceId];
    const coords = this.getTransformedCoords(piece.coords, this.draggedPiece.rotation, this.draggedPiece.flipped);

    let isValid = true;

    // Check if placement is valid
    for (const [pr, pc] of coords) {
      const br = r + pr;
      const bc = c + pc;

      if (br < 0 || br >= this.rows || bc < 0 || bc >= this.cols || (this.grid[br][bc] !== null && this.grid[br][bc] !== pieceId)) {
        isValid = false;
      }
    }

    // Highlight snapped cells
    coords.forEach(([pr, pc]) => {
      const br = r + pr;
      const bc = c + pc;
      if (br >= 0 && br < this.rows && bc >= 0 && bc < this.cols) {
        const cell = this.container.querySelector(`.grid-cell[data-row="${br}"][data-col="${bc}"]`);
        if (cell) {
          cell.classList.add(isValid ? 'snap-valid' : 'snap-invalid');
          cell.style.setProperty('--piece-color', piece.color);
        }
      }
    });
  }

  clearSnapPreview() {
    const cells = this.container.querySelectorAll('.grid-cell');
    cells.forEach(cell => {
      cell.classList.remove('snap-valid', 'snap-invalid');
      cell.style.removeProperty('--piece-color');
    });
  }

  rotateDraggedPiece() {
    if (!this.draggedPiece) return;
    this.draggedPiece.rotation = (this.draggedPiece.rotation + 90) % 360;
    audio.playRotate();
    this.updateDragElementTransform();
  }

  flipDraggedPiece() {
    if (!this.draggedPiece) return;
    this.draggedPiece.flipped = !this.draggedPiece.flipped;
    audio.playRotate();
    this.updateDragElementTransform();
  }

  endDrag(clientX, clientY) {
    if (!this.draggedPiece) return;

    const boardRect = this.container.getBoundingClientRect();
    const relativeX = clientX - boardRect.left;
    const relativeY = clientY - boardRect.top;

    const snapC = Math.round((relativeX - this.draggedPiece.offsetX) / this.cellSize);
    const snapR = Math.round((relativeY - this.draggedPiece.offsetY) / this.cellSize);

    // Check if drop is completely outside the board boundaries (with a 10px buffer)
    const buffer = 10;
    const isOutsideBoard = (
      clientX < boardRect.left - buffer ||
      clientX > boardRect.right + buffer ||
      clientY < boardRect.top - buffer ||
      clientY > boardRect.bottom + buffer
    );

    let placed = false;
    if (!isOutsideBoard) {
      placed = this.placePiece(
        this.draggedPiece.id,
        snapR,
        snapC,
        this.draggedPiece.rotation,
        this.draggedPiece.flipped
      );
    }

    // Remove dragging element
    this.draggedPiece.element.remove();

    if (!placed) {
      // Revert placement or remove if drag was from board
      if (this.draggedPiece.isFromBoard) {
        if (isOutsideBoard) {
          // If dragged off the board, remove it and put it back to the pool (tray)
          this.removePiece(this.draggedPiece.id);
        } else {
          // If dropped on the board invalidly, snap back to its original position
          const { r, c } = this.draggedPiece.originalPos;
          this.placePiece(
            this.draggedPiece.id,
            r,
            c,
            this.draggedPiece.rotation,
            this.draggedPiece.flipped,
            true
          );
        }
      } else {
        // Return to piece tray
        audio.playClick();
      }
    }

    this.draggedPiece = null;
    this.clearSnapPreview();
  }

  setupGlobalListeners() {
    // Listen for drag move/end globally
    window.addEventListener('mousemove', (e) => {
      if (this.draggedPiece) this.moveDrag(e.clientX, e.clientY);
    });

    window.addEventListener('touchmove', (e) => {
      if (this.draggedPiece) {
        this.moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });

    window.addEventListener('mouseup', (e) => {
      if (this.draggedPiece) this.endDrag(e.clientX, e.clientY);
    });

    window.addEventListener('touchend', (e) => {
      if (this.draggedPiece) {
        const changedTouch = e.changedTouches[0];
        this.endDrag(changedTouch.clientX, changedTouch.clientY);
      }
    });

    // Keyboard controls for active dragging piece
    window.addEventListener('keydown', (e) => {
      if (!this.draggedPiece) return;

      if (e.key === 'r' || e.key === 'R') {
        this.rotateDraggedPiece();
        // Re-trigger movement calculations to refresh preview alignment
        // We simulate a mouse move at the current element coordinates
        const rect = this.draggedPiece.element.getBoundingClientRect();
        this.moveDrag(rect.left + this.draggedPiece.offsetX, rect.top + this.draggedPiece.offsetY);
      }

      if (e.key === 'f' || e.key === 'F') {
        this.flipDraggedPiece();
        const rect = this.draggedPiece.element.getBoundingClientRect();
        this.moveDrag(rect.left + this.draggedPiece.offsetX, rect.top + this.draggedPiece.offsetY);
      }
    });
  }

  checkCompletion() {
    // Check if grid is entirely filled (no nulls)
    let isFilled = true;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] === null) {
          isFilled = false;
          break;
        }
      }
    }

    if (isFilled) {
      audio.playSuccess();
      this.onComplete();
    }
  }
}
