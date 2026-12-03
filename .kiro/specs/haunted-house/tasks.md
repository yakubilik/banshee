# Implementation Plan: Haunted House Demo Application

## Overview

This implementation plan outlines the steps to create the Haunted House demo application for Banshee, including Vite multi-page configuration, vanilla TypeScript implementation with zero runtime dependencies, dark theme styling, shopping cart functionality, coupon system, and four intentionally planted bugs for demonstration purposes.

## Tasks

- [x] 1.1 Update `apps/site/vite.config.ts` with multi-page build configuration
- [x] 1.2 Create `apps/site/haunted-house/index.html` with dark theme structure
- [x] 1.3 Create `apps/site/src/haunted-house/styles.css` with visual design
- [x] 1.4 Verify development server serves `/haunted-house/` path
  - **Validates:** Requirements 1.1, 1.2, 2.3, 2.4

- [x] 2.1 Create `apps/site/src/haunted-house/catalog.ts` with product definitions
- [x] 2.2 Create `apps/site/src/haunted-house/state.ts` with state management
- [x] 2.3 Create `apps/site/src/haunted-house/render.ts` with rendering logic
- [x] 2.4 Implement initial state with 1 Black Candle gift
  - **Validates:** Requirements 2.1, 3.4, 4.1, 4.3, 4.4, 4.5, 5.4, 6.1, 6.2, 6.3

- [x] 3.1 Create `apps/site/src/haunted-house/main.ts` with event handling
- [x] 3.2 Implement bug (a): Exception via invalid quantity and coupon normalization
- [x] 3.3 Implement bug (b): Invariant violation with negative total
- [x] 3.4 Implement bug (c): Exception via coupon baseline mismatch
- [x] 3.5 Implement bug (d): Console error for stock violation
- [x] 3.6 Implement deterministic behavior rules
  - **Validates:** Requirements 3.1, 3.2, 3.3, 4.2, 5.1, 5.2, 5.3, 9.1, 9.2, 9.3, 9.4, 9.5

- [x] 4.1 Expose `window.hauntedHouse` testing interface
- [x] 4.2 Create global TypeScript declarations
- [x] 4.3 Create `apps/site/haunted-house/BUGS.md` documentation
- [x] 4.4 Verify no bug indicators in source code
  - **Validates:** Requirements 8.1, 8.2, 8.3, 9.5

- [x] 5.1 Run `pnpm -r build` to verify builds
- [x] 5.2 Run `pnpm --filter @banshee/site typecheck` for TypeScript
- [x] 5.3 Test all functionality with valid inputs
- [x] 5.4 Verify deterministic behavior
- [x] 5.5 Reproduce all four planted bugs
  - **Validates:** Requirements 1.3, 7.1, 7.2, 7.3, 7.4

## Task Dependency Graph

```json
{
  "waves": [
    {
      "id": 0,
      "name": "Foundation",
      "tasks": ["1.1", "1.2", "1.3", "1.4"],
      "description": "Setup Vite configuration, HTML structure, and styling"
    },
    {
      "id": 1,
      "name": "Core Logic",
      "tasks": ["2.1", "2.2", "2.3", "2.4"],
      "dependsOn": [0],
      "description": "Implement catalog, state management, and rendering logic"
    },
    {
      "id": 2,
      "name": "Event Handling",
      "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6"],
      "dependsOn": [1],
      "description": "Add event handlers and implement all four planted bugs"
    },
    {
      "id": 3,
      "name": "Testing Interface",
      "tasks": ["4.1", "4.2", "4.3", "4.4"],
      "dependsOn": [1, 2],
      "description": "Add testing interface and bug documentation"
    },
    {
      "id": 4,
      "name": "Verification",
      "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5"],
      "dependsOn": [0, 1, 2, 3],
      "description": "Final build verification and testing"
    }
  ]
}
```

**Dependencies:**
1. Task 1 (Foundation) must complete before Task 2-3 (Core Logic) - need HTML structure and Vite config
2. Tasks 2-3 (Core Logic) must complete before Task 4 (Testing Interface) - need state management and event handlers
3. All tasks must complete before Task 5 (Verification) - final verification of complete system

## Notes

### Technical Constraints
- Zero runtime dependencies beyond TypeScript and Vite
- No frameworks (React, Vue, etc.) - pure vanilla TypeScript
- Deterministic behavior: no Math.random, Date, async operations
- All UI updates synchronous via single render() function
- No localStorage, fetch, or external API calls

### Bug Implementation Guidelines
- Bugs must be implemented exactly as specified in design.md
- No comments or identifiers indicating "bug", "planted", or "intentional"
- Source code should appear as normal application logic
- Bug documentation only in BUGS.md file

### Styling Requirements
- Dark theme with #0b0a10 background
- Serif display font for headings, clean sans for body
- CSS-only animations (candle flicker)
- High contrast text with minimum 16px size
- Responsive 3-column grid layout

### Testing Considerations
- Manual testing of all four bug reproduction paths
- Visual verification of dark theme implementation
- Cross-browser testing (modern browsers only)
- No unit tests - tested via Banshee monkey testing
