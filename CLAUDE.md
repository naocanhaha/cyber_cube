# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Cyber Cube (赛博魔方) is a 3D cyberpunk-styled Rubik's Cube application built with TypeScript, Vite, and Three.js. It integrates the Kociemba algorithm for automatic cube solving.

## Commands

### Package Manager
**IMPORTANT**: This project enforces `pnpm` usage via preinstall hook. Never use `npm` or `yarn`.

```bash
pnpm install        # Install dependencies (use --frozen-lockfile in CI)
pnpm dev           # Start dev server on port 5000
pnpm build         # Build for production (outputs to dist/)
pnpm start         # Preview production build on port 5000
pnpm lint          # Run ESLint
pnpm ts-check      # Run TypeScript type checking
```

### Direct Vite Commands
```bash
npx vite --port 5000           # Start dev server directly
npx vite build                  # Build directly
npx vite preview --port 5000    # Preview build directly
```

## Architecture

### Core Components

The application follows a modular architecture with clear separation of concerns:

**`RubiksCube.ts`** - The 3D rendering and interaction engine
- Uses Three.js for 3D rendering with 27 individual cubies
- Handles direct drag-to-rotate interaction via raycasting
- Manages animation queue for smooth sequential rotations
- Tracks cube state via cubejs library for solver integration
- Key methods: `rotate()`, `rebuildCubies()`, mouse event handlers

**`KociembaSolver.ts`** - Cube solver adapter layer
- Wraps the cubejs library (Kociemba's two-phase algorithm)
- `initKociembaSolver()` - **Takes 4-5 seconds to initialize**, must be awaited
- `parseSolution()` - Converts solution strings to Rotation[] array
- `formatSolution()` - Formats solution for display

**`main.ts`** - Application entry and UI orchestration
- Initializes Three.js scene, camera, renderer, and OrbitControls
- Builds cyberpunk-styled UI via HTML strings
- Connects UI buttons to cube actions (scramble, solve, reset)
- Initializes the Kociemba solver asynchronously

**`cubejs.d.ts`** - Type definitions
- Provides TypeScript types for the cubejs library
- Cube state is tracked via a 54-character string (9 chars per face)

### Data Flow

1. **User Interaction**: Mouse drag → raycasting → detect cubie and face → determine rotation axis and layer
2. **Rotation**: `rotate()` → animate layer → update cubejs state → log with `[Rotate]` prefix
3. **Solving**: Get cubejs state string → pass to solver → parse solution → queue rotations

### Important State Tracking

The cube maintains dual state representation:
- **Visual**: Three.js meshes with positions and rotations
- **Logical**: cubejs instance tracking current configuration via state string

After every rotation, both states are synchronized. Use `cube.getCubeStateString()` and `cube.isSolved()` for debugging.

## Important Conventions

### Cube Notation
Standard Rubik's Cube notation is used:
- **Faces**: U (up), D (down), F (front), B (back), R (right), L (left)
- **Modifiers**: `'` (prime/counter-clockwise), `2` (double)
- **Middle layers**: M (middle vertical), E (middle horizontal), S (middle front-back)
  - Note: E and S rotations are disabled in drag interaction for UX reasons

### Rotation Properties
- Animation duration: 200ms per rotation
- Smart snapping: Automatically aligns to nearest 90-degree position after drag
- Middle layer rotation: Only M (middle vertical) is enabled via drag

### TypeScript Guidelines
- Strict mode is enabled (`strict: true` in tsconfig.json)
- Use `// @ts-ignore` only for cubejs library type issues
- Always define return types for functions
- Dispose of Three.js geometries and materials when removing objects

### Color Mapping
```typescript
COLORS.WHITE:   0xffffff   // Up (U)
COLORS.YELLOW:  0xffff00   // Down (D)
COLORS.RED:     0xff0000   // Front (F)
COLORS.ORANGE:  0xff8c00   // Back (B)
COLORS.BLUE:    0x0000ff   // Right (R)
COLORS.GREEN:   0x00ff00   // Left (L)
```

## Development Notes

### Kociemba Solver Initialization
The solver requires 4-5 seconds to initialize. When adding features that need solving:
1. Call `initKociembaSolver()` on app startup (already done in main.ts)
2. Check `isSolverInitialized()` before attempting to solve
3. Handle the async initialization gracefully in the UI

### Three.js Coordinate System
- X axis: left-right (-1 to 1)
- Y axis: down-up (-1 to 1)
- Z axis: back-front (-1 to 1)
- Cubies are positioned at integer coordinates from -1 to 1

### Debugging
- Check browser console for rotation logs (prefixed with `[Rotate]`)
- Use `cube.isSolved()` to verify cube state
- Use `cube.getCubeStateString()` to examine internal state representation

### File Structure
```
src/
├── RubiksCube.ts      # 3D cube rendering and interaction
├── KociembaSolver.ts  # Solver integration
├── main.ts            # App entry, UI, and orchestration
├── index.ts           # Bootstrap
├── index.css          # Tailwind global styles
└── cubejs.d.ts        # cubejs type definitions
```
