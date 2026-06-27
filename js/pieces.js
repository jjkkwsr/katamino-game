/**
 * Katamino Pieces Definition & Helper Functions
 * 
 * Defines the 12 unique pentomino shapes (F, I, L, N, P, T, U, V, W, X, Y, Z),
 * precomputes all unique rotations/reflections, and provides helpers
 * for SVG rendering.
 */

// Coordinates represented as [row, col] offsets from top-left.
export const PENTOMINO_DEFS = {
  F: {
    id: 'F',
    name: 'F Pentomino',
    color: 'hsl(340, 100%, 65%)', // Neon Pink
    coords: [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]]
  },
  I: {
    id: 'I',
    name: 'I Pentomino',
    color: 'hsl(190, 100%, 50%)', // Neon Cyan
    coords: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]
  },
  L: {
    id: 'L',
    name: 'L Pentomino',
    color: 'hsl(30, 100%, 60%)', // Neon Orange
    coords: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]]
  },
  N: {
    id: 'N',
    name: 'N Pentomino',
    color: 'hsl(280, 100%, 65%)', // Neon Purple
    coords: [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1]]
  },
  P: {
    id: 'P',
    name: 'P Pentomino',
    color: 'hsl(90, 85%, 50%)', // Neon Lime
    coords: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]]
  },
  T: {
    id: 'T',
    name: 'T Pentomino',
    color: 'hsl(0, 100%, 60%)', // Neon Red
    coords: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]]
  },
  U: {
    id: 'U',
    name: 'U Pentomino',
    color: 'hsl(50, 100%, 55%)', // Neon Yellow
    coords: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]]
  },
  V: {
    id: 'V',
    name: 'V Pentomino',
    color: 'hsl(150, 100%, 45%)', // Neon Mint
    coords: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]]
  },
  W: {
    id: 'W',
    name: 'W Pentomino',
    color: 'hsl(215, 100%, 60%)', // Neon Royal Blue
    coords: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]]
  },
  X: {
    id: 'X',
    name: 'X Pentomino',
    color: 'hsl(170, 100%, 45%)', // Neon Turquoise
    coords: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]]
  },
  Y: {
    id: 'Y',
    name: 'Y Pentomino',
    color: 'hsl(310, 100%, 60%)', // Neon Magenta
    coords: [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1]]
  },
  Z: {
    id: 'Z',
    name: 'Z Pentomino',
    color: 'hsl(250, 100%, 65%)', // Neon Lavender
    coords: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]]
  }
};

/**
 * Normalizes a list of coordinates so they start at 0,0 and are sorted.
 */
export function normalize(pts) {
  const minR = Math.min(...pts.map(p => p[0]));
  const minC = Math.min(...pts.map(p => p[1]));
  return pts
    .map(([r, c]) => [r - minR, c - minC])
    .sort((a, b) => a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]);
}

/**
 * Rotates a shape 90 degrees clockwise.
 */
function rotate90(pts) {
  return pts.map(([r, c]) => [c, -r]);
}

/**
 * Mirror flips a shape horizontally.
 */
function reflect(pts) {
  return pts.map(([r, c]) => [r, -c]);
}

/**
 * Generates all unique orientations (rotations + reflections) of a piece.
 */
export function getUniqueOrientations(coords) {
  const orientations = [];
  const seenKeys = new Set();

  let current = coords;
  for (let r = 0; r < 4; r++) {
    addOrientation(current);
    addOrientation(reflect(current));
    current = rotate90(current);
  }

  function addOrientation(pts) {
    const norm = normalize(pts);
    const key = norm.map(([row, col]) => `${row},${col}`).join(';');
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      orientations.push(norm);
    }
  }

  return orientations;
}

// Precompute orientations and bounds for all pieces
export const PENTOMINOES = {};
Object.entries(PENTOMINO_DEFS).forEach(([id, piece]) => {
  const orientations = getUniqueOrientations(piece.coords);
  
  // Calculate bounding box dimensions for each orientation
  const orientationsWithBounds = orientations.map(coords => {
    const maxR = Math.max(...coords.map(p => p[0]));
    const maxC = Math.max(...coords.map(p => p[1]));
    return {
      coords,
      rows: maxR + 1,
      cols: maxC + 1
    };
  });

  PENTOMINOES[id] = {
    ...piece,
    orientations: orientationsWithBounds
  };
});

/**
 * Generates the SVG string representation of a pentomino orientation.
 */
export function generatePieceSVG(pieceId, orientationIndex = 0, cellSize = 30) {
  const piece = PENTOMINOES[pieceId];
  if (!piece) return '';
  const orient = piece.orientations[orientationIndex];
  if (!orient) return '';

  const width = orient.cols * cellSize;
  const height = orient.rows * cellSize;

  const coordSet = new Set(orient.coords.map(([r, c]) => `${r},${c}`));
  
  let content = '';
  
  // 1. Draw inner fills
  orient.coords.forEach(([r, c]) => {
    const x = c * cellSize;
    const y = r * cellSize;
    content += `
      <rect 
        x="${x}" 
        y="${y}" 
        width="${cellSize}" 
        height="${cellSize}" 
        fill="${piece.color}"
        stroke="${piece.color}"
        stroke-width="1"
      />`;
  });

  // 2. Draw outer boundary lines
  orient.coords.forEach(([r, c]) => {
    const x = c * cellSize;
    const y = r * cellSize;
    const S = cellSize;

    // Top
    if (!coordSet.has(`${r - 1},${c}`)) {
      content += `<line x1="${x}" y1="${y}" x2="${x + S}" y2="${y}" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />`;
    }
    // Bottom
    if (!coordSet.has(`${r + 1},${c}`)) {
      content += `<line x1="${x}" y1="${y + S}" x2="${x + S}" y2="${y + S}" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />`;
    }
    // Left
    if (!coordSet.has(`${r},${c - 1}`)) {
      content += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + S}" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />`;
    }
    // Right
    if (!coordSet.has(`${r},${c + 1}`)) {
      content += `<line x1="${x + S}" y1="${y}" x2="${x + S}" y2="${y + S}" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />`;
    }
  });

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 0 5px ${piece.color}bb);">
      ${content}
    </svg>
  `;
}
