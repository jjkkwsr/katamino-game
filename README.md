# 🧩 Katamino Cyber Puzzle & Solver

Welcome to the **Katamino Cyber Puzzle & Solver**—a premium, responsive web-based puzzle game and visual backtracking solver. Built with vanilla client-side web technologies, it features custom pentomino drag-and-drop gameplay, an interactive real-time AI solver, a native Web Audio API sound synthesizer, and sleek cyberpunk neon aesthetics.

---

## ✨ Features

- **Interactive Drag-and-Drop Board**: 
  - Smooth snap-to-grid alignment.
  - Full keyboard manipulation during dragging/focusing: Press `R` to rotate 90°, Press `F` to flip/mirror.
  - Multi-input compatibility (supports mouse and touch devices).

- **Real-Time Backtracking Solver**:
  - An optimized depth-first recursive backtracking solver.
  - Visual solve mode that demonstrates the AI search tree by placing and backtracking pieces in real-time.
  - Dynamic speed control slider (up to 1000 steps/sec) using cooperative generators to ensure the browser never freezes.
  - Capable of solving from a blank board or finding solutions around your existing custom piece placements!

- **Penta Levels (3 to 12) & Custom Boards**:
  - Automatically configures grid sizes from Penta 3 (5x3) up to Penta 12 (5x12), plus the classic 6x10 board layout.
  - Choose and toggle which of the 12 pentominoes (F, I, L, N, P, T, U, V, W, X, Y, Z) are active.

- **Audio & Visual Excellence**:
  - **Synthesized Audio Engine**: Dynamically synthesizes gameplay sounds (clicks, place clicks, rotation whirs, and success melodies) using the **Web Audio API**—no heavy audio files to load.
  - **Glassmorphism Theme**: High-contrast, neon-glow dark interface styled using pure CSS variables and smooth GPU transitions.
  - **Victory Celebrations**: A canvas particle firework animation bursts upon successfully filling the grid.

---

## 🚀 How to Run Locally

You can launch and play the game using either of the following methods:

### Method 1: Local Development Server (Recommended)
Because this application uses native ES Modules, some browsers restrict module importing when loading files directly via the `file://` protocol. Running a simple local server is recommended.

In your terminal, navigate to the folder and run:
```bash
# Using Node.js npx:
npx serve .

# Or using Python:
python -m http.server 8000
```
Then open `http://localhost:3000` (or `http://localhost:8000` for Python) in your browser.

### Method 2: Direct File Loading
If your browser configuration allows local module loading, you can simply double-click the [index.html](index.html) file to play immediately.

---

## 🕹️ Controls Guide

1. **Place Pieces**: Left-click and hold (or tap and hold on mobile) on any piece in the tray or on the board, drag it over the grid, and release to drop.
2. **Rotate**: While dragging/holding a piece, press **`R`** on your keyboard to rotate it 90 degrees.
3. **Flip**: While dragging/holding a piece, press **`F`** on your keyboard to mirror/flip it.
4. **Auto-Solve**: Adjust the speed slider, make sure your active pieces count matches the grid size, and click **Solve Puzzle** to watch the AI work.

---

## 🛠️ Built With

- **HTML5 & CSS3** (Flexbox, CSS Grid, Custom Properties, Glassmorphism gradients)
- **Vanilla ES6 Javascript** (Modular structure, Generators for cooperative multitasking, canvas animation loops)
- **Web Audio API** (Procedural synthesizer voice generation)
