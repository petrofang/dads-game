# Ember Atlas

A playable life-and-legacy roguelite. This reset centers a persistent procedural
realm, short human lives, village trust, discovered places, relics, and heir
continuity rather than a static trailer or isolated map prototype.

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

Click a passable tile or use WASD/arrow keys to move. Use **E** to inspect the
current tile and **C** to make camp. Progress is saved automatically in the
browser.

## GitHub Pages

This repo is configured to deploy on push to `main` via `.github/workflows/deploy-pages.yml`.

The game is published automatically on pushes to `main` at:

`https://petrofang.github.io/dads-game/`
