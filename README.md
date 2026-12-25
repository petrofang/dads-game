# Ember Atlas

A playable **command-cascade roguelite** focused on a controller commander,
faction politics, seasonal order resolution, morale/approval-driven disobedience,
and up to 16 malleable commanders in one persistent seed.

**Now optimized for mobile platforms** with touch gestures, responsive layouts, and an always-visible game board.

The overland now uses a **much larger world** with smooth camera-follow traversal:
you run continuously across the map instead of hopping one rigid square at a time.

The roguelite hook is a **solo start**: first run opens with only the controller.
You unlock additional retainer slots by building clout (legacy, reputation, exploration)
and through heir cycles.

## Sacred geometry combat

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

Click a passable tile or use WASD/arrow keys to move.

- Use **E** (or **Approach location**) to trigger location choices.
- Click commanders to issue orders (`hold`, `patrol`, `raid`, `trade`, `inspire`) and cycle gear.
- Use **Run season** to resolve all commander directives and faction shifts.
- Use **Skirmish** for real-time gesture-casting combat.
- Use **Rest one year** to age forward and build legacy continuity.
- On mobile, use the bottom HUD tabs (**Party/Life/Politics/Log**) and quick actions.

Progress is saved automatically in browser storage.

## GitHub Pages

This repo is configured to deploy on push to `main` via `.github/workflows/deploy-pages.yml`.

The game is published automatically on pushes to `main` at:

`https://petrofang.github.io/dads-game/`
