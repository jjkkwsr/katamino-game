/**
 * Katamino Puzzle Solver
 * 
 * Implements an optimized backtracking algorithm.
 * Supports both instant solving and step-by-step visual solving
 * using generators for cooperative non-blocking scheduling.
 */

import { PENTOMINOES } from './pieces.js';

/**
 * Checks if the grid configuration is mathematically possible to solve.
 * Returns { solvable: true } or { solvable: false, size, r, c }.
 * An empty space region must have a size divisible by 5.
 */
export function checkGridFeasibility(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const visited = Array(rows).fill(null).map(() => Array(cols).fill(false));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === null && !visited[r][c]) {
        let size = 0;
        const queue = [[r, c]];
        visited[r][c] = true;

        while (queue.length > 0) {
          const [currR, currC] = queue.shift();
          size++;

          const neighbors = [
            [currR - 1, currC],
            [currR + 1, currC],
            [currR, currC - 1],
            [currR, currC + 1]
          ];

          for (const [nr, nc] of neighbors) {
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
              if (grid[nr][nc] === null && !visited[nr][nc]) {
                visited[nr][nc] = true;
                queue.push([nr, nc]);
              }
            }
          }
        }

        if (size % 5 !== 0) {
          return { solvable: false, size, r, c };
        }
      }
    }
  }

  return { solvable: true };
}

/**
 * Checkerboard parity test.
 * Counts empty cells with even vs odd coordinate sums.
 * Every piece except 'X' covers exactly 3 of one color and 2 of the other (diff 1).
 * 'X' covers 4 of one and 1 of the other (diff 3).
 * Returns true if solvable, false if mathematically impossible.
 */
export function checkParityFeasibility(grid, remainingPieces) {
  let B = 0;
  let W = 0;
  const rows = grid.length;
  const cols = grid[0].length;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === null) {
        if ((r + c) % 2 === 0) {
          B++;
        } else {
          W++;
        }
      }
    }
  }

  const N = remainingPieces.length;
  const hasX = remainingPieces.includes('X');
  const k = hasX ? 1 : 0;

  const diff = Math.abs(B - W);
  
  // Parity check: sum of N odd numbers must match (B - W) parity
  if (diff % 2 !== N % 2) {
    return false;
  }

  // Max diff check: maximum parity imbalance we can satisfy
  const maxDiff = (N - k) + k * 3;
  if (diff > maxDiff) {
    return false;
  }

  return true;
}

/**
 * Backtracking solver generator.
 * Yields the board state at key decision points.
 * 
 * @param {Array<Array<string|null>>} grid - Current board grid
 * @param {Array<string>} pieceIds - Array of active piece IDs to place
 * @param {Object} options - Solver configuration
 */
export function* solveGenerator(grid, pieceIds, options = {}) {
  const rows = grid.length;
  const cols = grid[0].length;
  const usedPieces = new Set();
  const prune = options.prune !== false; // Prune branch if infeasible (default to true)
  
  // Track stats
  const stats = {
    steps: 0,
    solutionsFound: 0
  };

  // Find the first empty cell in row-major order
  function findFirstEmpty() {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === null) {
          return { r, c };
        }
      }
    }
    return null;
  }

  function* backtrack() {
    stats.steps++;
    
    // Yield every N steps to allow visual updates
    if (stats.steps % (options.yieldInterval || 1) === 0) {
      yield { grid: copyGrid(grid), stats, isSolution: false };
    }

    const emptyCell = findFirstEmpty();
    
    // If no empty cells, we successfully filled the board!
    if (!emptyCell) {
      stats.solutionsFound++;
      yield { grid: copyGrid(grid), stats, isSolution: true };
      return true;
    }

    const { r: emptyR, c: emptyC } = emptyCell;

    // Try placing each unused piece
    for (const pieceId of pieceIds) {
      if (usedPieces.has(pieceId)) continue;

      const piece = PENTOMINOES[pieceId];
      if (!piece) continue;

      // Try each unique orientation of the piece
      for (let oIdx = 0; oIdx < piece.orientations.length; oIdx++) {
        const orient = piece.orientations[oIdx];
        
        // Align orient.coords[0] directly at emptyR, emptyC.
        const pr0 = orient.coords[0][0];
        const pc0 = orient.coords[0][1];
        const offsetR = emptyR - pr0;
        const offsetC = emptyC - pc0;

        // Check if piece fits
        let fits = true;
        for (const [pr, pc] of orient.coords) {
          const br = offsetR + pr;
          const bc = offsetC + pc;

          if (br < 0 || br >= rows || bc < 0 || bc >= cols || grid[br][bc] !== null) {
            fits = false;
            break;
          }
        }

        if (fits) {
          // Place piece
          usedPieces.add(pieceId);
          for (const [pr, pc] of orient.coords) {
            grid[offsetR + pr][offsetC + pc] = pieceId;
          }

          // Feasibility check: only search further if this branch is feasible
          let isFeasible = true;
          if (prune) {
            isFeasible = checkGridFeasibility(grid).solvable;
            if (isFeasible) {
              const remaining = pieceIds.filter(id => !usedPieces.has(id));
              isFeasible = checkParityFeasibility(grid, remaining);
            }
          }

          let solved = false;
          if (isFeasible) {
            // Recurse
            solved = yield* backtrack();
          }

          // Backtrack
          for (const [pr, pc] of orient.coords) {
            grid[offsetR + pr][offsetC + pc] = null;
          }
          usedPieces.delete(pieceId);

          if (solved && !options.findAll) {
            return true;
          }
        }
      }
    }

    return false;
  }

  yield* backtrack();
}

/**
 * Creates a deep copy of a 2D grid array.
 */
function copyGrid(grid) {
  return grid.map(row => [...row]);
}
