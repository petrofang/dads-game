# 2.75D Graphics System — Stat-Driven Visuals

## Overview

**Ember Atlas** has been completely rebuilt with a **2.75D graphics engine** using Three.js. The visual aesthetic dynamically reflects core game mechanics:

- **Morale** → commander appearance, animation speed, environmental mood
- **Approval** → color palette, lighting, terrain hue
- **Disobedience** → particle effects, body deformation, instability
- **Legacy** → sacred geometry scale, rotation, brightness

## Architecture

### Core Modules

#### `src/graphics/scene-manager.ts`
Manages the Three.js scene, camera, and lighting.
- **2.75D Camera**: Orthographic projection at isometric angle (30°, 30°, 30°)
- **Mood Lighting**: Ambient brightness and fog color respond to world morale/approval
- **Shadows**: PCF shadow mapping for depth perception
- **Rim Lighting**: Subtle blue-ish rim light adds 3D depth

#### `src/graphics/commander-3d.ts`
Procedurally generated commander entities that reflect game state.
- **Body**: Capsule geometry that deforms with disobedience (slouch/twitchy)
- **Head**: Icosahedron that rotates based on approval (looking down = sad)
- **Aura**: Glowing sphere that changes color and opacity with morale/approval
- **Disobedience Particles**: Chaotic red particles emit when disobedience > 0.6
- **Labels**: Canvas-based sprite labels with commander names

#### `src/graphics/world-environment.ts`
Procedural world terrain and ambient effects.
- **Terrain**: Procedurally generated with Perlin-like noise
- **Village Markers**: Orbiting glowing spheres + rotating rings
- **Grid Helper**: Subtle spatial reference grid
- **Mood Changes**: Terrain color/roughness shifts with world state

#### `src/graphics/sacred-geometry.ts`
Sacred geometry system including Platonic solids and 4D hypershapes.

**Platonic Solids** (classic 3D):
- Tetrahedron, Cube, Octahedron, Dodecahedron, Icosahedron, Sphere
- Each responds to morale/approval/disobedience
- Ring of 6 solids orbits the central world

**Hypershapes** (4D → 3D projection):
- **Tesseract** (4D hypercube): 16 vertices, 32 edges
- **4-Simplex** (4D tetrahedron): 5 vertices, 10 edges
- Uses **stereographic projection** to render 4D geometry in 3D space
- Wireframe rendering with colors that shift based on approval

### Game State → Visual Feedback

```
Commander Morale
├─ Body animation speed (rotation)
├─ Head brightness
└─ Body vertical bounce

Commander Approval
├─ Body hue (green = happy, blue = sad)
├─ Head color saturation
└─ Scene fog color

Commander Disobedience
├─ Body deformation (slouch/wobble)
├─ Head erratic rotation
├─ Particle emission (chaos effect)
└─ Scale jitter

World Morale
├─ Ambient light intensity
├─ Sacred geometry rotation speed
├─ Terrain roughness
└─ Village marker pulse rate

World Approval
├─ Scene fog hue (cyan = disapproval, gold = approval)
├─ Sacred geometry scale
└─ Terrain color saturation
```

## Technical Details

### 2.75D Camera System
```typescript
// Isometric orthographic projection
camera = new THREE.OrthographicCamera(-width/scale, width/scale, height/scale, -height/scale, 0.1, 1000);
camera.position.set(30, 25, 30);
camera.lookAt(0, 5, 0);
```

This provides:
- Classic isometric look (45° angle, no perspective distortion)
- Full 3D rendering (lighting, shadows, materials)
- Smooth camera movement without perspective shift

### 4D Hypershape Projection
```typescript
function project4Dto3D(p4: number[]): THREE.Vector3 {
  // Stereographic projection from 4D to 3D
  const scale = 2.0 / (1.0 - p4[3]);
  return new THREE.Vector3(p4[0] * scale, p4[1] * scale, p4[2] * scale);
}
```

A **tesseract** (4D cube) has:
- 16 vertices in 4D space
- 32 edges connecting them
- When projected to 3D, it rotates through 4D space, revealing different cross-sections

A **4-simplex** (4D tetrahedron) has:
- 5 vertices
- 10 edges
- More compact than tesseract, represents geometric simplicity

### Mobile-First Responsive Design
- **Canvas fills viewport**: Game board always visible and primary
- **HUD overlay**: Top-left corner with year, morale, approval, legacy
- **Commander panel**: Right sidebar with detailed stats (scrollable)
- **Touch-friendly**: Built for mobile-first input (taps, swipes planned)

## Gameplay Integration

The game state updates at 60 FPS:
1. **Commanders** update morale/approval naturally or in response to cascade rules
2. **Game state** calculates world morale/approval averages
3. **Graphics** update:
   - Each commander's 3D appearance reflects their state
   - Scene lighting shifts with world mood
   - Sacred geometry animates based on legacy and approval
   - Terrain color/roughness changes with chaos level

### Season Resolution
When a season ends:
- Commanders' disobedience is calculated
- Approval changes based on cascade rules
- Visual feedback: HUD updates with season summary
- Next season begins with new visual state

## Performance Considerations

- **Shadow mapping**: PCF shadows at 2048x2048 resolution
- **Particle limits**: Max 20 particles per commander, only spawned when needed
- **Geometry pooling**: Reuse commander meshes, only update materials
- **Canvas texture**: Commander labels use CanvasTexture (single render per update)

## Future Enhancements

- **Combat encounter visuals**: 3D duel arena with sacred geometry spell effects
- **Death/heir transition animation**: Fade to new generation with visual continuity
- **Seasonal weather**: Procedural sky, storms, atmospheric effects
- **Political faction colors**: Each faction faction has distinct aura colors
- **Legacy visualization**: Ancestor spirits orbiting as faint ghosts
- **Camera controls**: Zoom, pan, rotate for exploration
- **Touch gestures**: Swipe to move, pinch to zoom, tap to select

## Asset Structure

```
src/
├── graphics/
│   ├── scene-manager.ts       # 3D scene, camera, lighting
│   ├── commander-3d.ts        # Procedural commander entities
│   ├── world-environment.ts    # Terrain, villages, ambient effects
│   ├── sacred-geometry.ts      # Platonic solids + 4D hypershapes
│   └── ...
├── main.ts                    # Game loop, state management, integration
└── style.css                  # Mobile-first responsive styles
```

## Running the Game

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:5174)
npm run dev

# Build for production
npm run build

# Run tests
npm test
```

The 3D scene initializes automatically on page load, spawning commanders around the central tesseract and running the game loop at 60 FPS.
