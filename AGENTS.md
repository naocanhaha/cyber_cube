# AGENTS.md - Developer Guidelines for Cyber Cube

This file provides guidelines and commands for agentic coding agents working in this repository.

## Project Overview

A Cyberpunk Rubik's Cube 3D visualization and solver application built with Vanilla TypeScript, Vite, and Three.js.

## Build, Lint, and Test Commands

### Installation
```bash
pnpm install
```

### Development
```bash
pnpm dev          # Start development server on port 5000
pnpm start        # Start HTTP server for built files
```

### Build
```bash
pnpm build        # Install dependencies and build for production
```

### Linting & Type Checking
```bash
pnpm lint         # Run ESLint
pnpm ts-check     # Run TypeScript type checking
```

### Running Single Tests
> **Note:** This project currently has no test suite configured.

To add tests in the future, consider using:
- Vitest (integrates well with Vite)
- Run specific test: `npx vitest run --testNamePattern="test name"`

## Code Style Guidelines

### General Principles
- Use TypeScript with strict mode enabled (`strict: true` in tsconfig.json)
- Prefer explicit types over `any`; avoid using `any` when possible
- Use `// @ts-ignore` only when absolutely necessary (e.g., for cubejs library type issues)

### Imports
- Use ES module syntax: `import { foo } from './module'`
- Use named imports for clarity: `import * as THREE from 'three'`
- Third-party imports first, then local imports

### Formatting
- Use 2 spaces for indentation
- Use single quotes for strings
- Use semicolons at the end of statements
- Maximum line length: 100 characters (soft guideline)

### TypeScript Conventions
- Use interfaces for object shapes and types for unions/enums
- Use `type` for aliases and unions
- Always define return types for functions
- Use proper TypeScript types (e.g., `number`, `string`, `boolean`) instead of `Object`

### Naming Conventions
- **Classes**: PascalCase (e.g., `RubiksCube`, `KociembaSolver`)
- **Functions/Variables**: camelCase (e.g., `initApp`, `isAnimating`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `COLORS.WHITE`)
- **Interfaces/Types**: PascalCase (e.g., `RotationDirection`, `DragState`)
- **Files**: kebab-case (e.g., `rubiks-cube.ts`, `main.ts`)

### Error Handling
- Use try-catch blocks for async operations
- Log errors with `console.error()` including context
- Provide meaningful error messages
- Example:
  ```typescript
  try {
    this.cubeState.move(rotation);
  } catch (e) {
    console.error('Failed to update cube state:', e);
  }
  ```

### Async/Await
- Always handle async operations with proper try-catch
- Use `Promise<void>` for async functions that don't return values
- Example:
  ```typescript
  public async rotate(rotation: Rotation): Promise<void> {
    if (this.isAnimating) {
      this.animationQueue.push(rotation);
      return;
    }
    // ...
  }
  ```

### Class Structure
- Group related methods together
- Use private fields with `#` prefix or `private` keyword
- Place constructor after static properties and before instance methods
- Group: static properties → constructor → public methods → private methods

### Three.js Specific
- Dispose of geometries and materials when removing objects
- Use proper vector types: `THREE.Vector3`, `THREE.Vector2`
- Use `requestAnimationFrame` for animation loops

### React/Component Patterns (if adding UI later)
- Use functional components with hooks
- Keep components small and focused
- Extract reusable logic into custom hooks

## Project Structure

```
cube_world/
├── src/
│   ├── RubiksCube.ts      # Main 3D cube logic
│   ├── KociembaSolver.ts  # Cube solver integration
│   ├── main.ts            # Application entry and UI
│   ├── index.ts           # Bootstrap
│   └── index.css          # Global styles
├── scripts/
│   ├── build.sh           # Build script
│   ├── dev.sh             # Dev server script
│   └── start.sh           # Start production server
├── package.json
├── tsconfig.json
├── vite.config.ts
└── eslint.config.mjs
```

## Common Tasks

### Adding a New Feature
1. Create a new TypeScript file in `src/`
2. Export types and functions as needed
3. Import and use in `main.ts` or other modules
4. Run `pnpm lint` and `pnpm ts-check` before committing

### Modifying the 3D Cube
- Edit `src/RubiksCube.ts` - contains all cube rendering and interaction logic
- Use `THREE.BoxGeometry` for cubies
- Use `THREE.Group` for rotating layers
- Animation duration: 200ms per rotation

### Debugging
- Check browser console for logs (prefixed with `[Rotate]`)
- Use `cube.getCubeStateString()` for internal state
- Use `cube.isSolved()` to check if cube is solved

## Environment Variables
- No environment variables currently required
- Uses `.env` support via `dotenv` if needed

## Dependencies
- **Runtime**: three, cubejs, dotenv, @supabase/supabase-js
- **Dev**: vite, typescript, eslint, tailwindcss, postcss
