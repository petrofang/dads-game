# Ember Atlas — Mobile-First Roguelite

A playable **command-cascade roguelite** focused on a controller commander, faction politics, seasonal order resolution, morale/approval-driven disobedience, and up to 16 malleable commanders in one persistent seed.

## Mobile-First Design

The game is built with mobile devices as the primary platform, with a focus on:

- **Game board always visible** - The main gameplay canvas is never covered by UI elements
- **Overlay panels** - Menus slide in from the right side as full-screen overlays
- **Touch-friendly controls** - Large touch targets (48px minimum), swipe gestures, and responsive layouts
- **Responsive layouts** - Scales gracefully from mobile phones to desktop displays

### UI Architecture

- **Game Board**: Canvas fills the entire viewport and is always interactive
- **HUD Bar**: Bottom tab bar on mobile (icons only), positioned top-right on desktop  
- **Panels**: Life, Party, Politics, and Log information slides in from the right
- **Modals**: Combat, death, and event overlays appear above all other UI

### Breakpoints

- **Mobile** (< 481px): Full-width panels, bottom tab bar
- **Tablet** (481px - 1024px): 320px side panels, smart touch targets
- **Desktop** (> 1024px): 360px sidebar panels, keyboard/mouse controls

## Sacred Geometry Combat

Combat includes an optional **real-time skirmish** layer with tactical pausing:

- Start a fight with **Skirmish**.
- Draw swipe gestures on the spell pad to cast sacred-geometry spells.
- Shapes map to forms (`tetra`, `cube`, `octa`, `dodeca`, `icosa`, `sphere`) and unlock by legacy.
- Gesture speed + path curvature drive impact (trackball-style impulse feel).
- Use **Pause/Resume** for tactical timing, then cast and reposition.

## Assets

Place incoming game assets under `public/assets/` for direct browser use. The
current repository includes:

- `public/assets/intro-1min20-narration-music.mp3`
- `public/assets/art/populous-diorama.webp`
- `public/assets/art/fable-storybook.webp`
- `public/assets/art/kingdoms-monarch.webp`

The full source pack remains in `.assets/Game media pack/` as creative
reference; trial images are not canon and are not all expected to ship.

## Run

```bash
npm install
npm run dev
```

## Validate

```bash
npm test
npm run build
```

## Play

**On Mobile:**
- Use the bottom tab bar (♥ Life, ⚔ Party, 👥 Politics, 📜 Log) to access panels
- Tap the game board to move or select
- Swipe to move your character across the overland map
- Long-press for context menus

**On Desktop:**
- Click a passable tile or use WASD/arrow keys to move
- Use **E** (or **Approach** button) to trigger location choices
- Click commanders to issue orders (`hold`, `patrol`, `raid`, `trade`, `inspire`)
- Use **Run season** to resolve all commander directives
- Use **Skirmish** for real-time gesture-casting combat
- Use **Rest one year** to age forward and build legacy continuity

Progress is saved automatically in browser storage.

## GitHub Pages

This repo is configured to deploy on push to `main` via `.github/workflows/deploy-pages.yml`.

The game is published automatically at:

`https://petrofang.github.io/dads-game/`

## Development

The codebase is organized as:

- `src/main.ts` - Core game logic, state management, and rendering
- `src/ui/layout.ts` - Mobile-first layout system and panel management
- `src/ui/touch.ts` - Touch gesture recognition and handling
- `src/style.css` - Mobile-first responsive styling
- `src/sim/` - Game simulation modules (PRNG, world generation, etc.)
- `src/audio/` - Audio synthesis and playback

The UI prioritizes the game board above all else, with menus as optional overlays.
