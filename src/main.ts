/**
 * Ember Atlas - 2.75D Roguelite with Sacred Geometry and Stat-Driven Visuals
 * 
 * Core game combining cascade mechanics, commanders, legacy, and
 * real-time 3D rendering that reflects game state.
 */

import * as THREE from 'three';
import { SceneManager } from './graphics/scene-manager';
import { Commander3D } from './graphics/commander-3d';
import { WorldEnvironment } from './graphics/world-environment';
import { createTesseract, create4Simplex, createPlatonicSolid } from './graphics/sacred-geometry';

// ============================================================================
// TYPES & STATE
// ============================================================================

interface Commander {
  id: string;
  name: string;
  morale: number;
  approval: number;
  disobedience: number;
  object3d?: Commander3D;
}

interface GameState {
  commanders: Commander[];
  controllerPosition: THREE.Vector3;
  worldMorale: number;
  worldApproval: number;
  age: number;
  year: number;
  legacy: number;
  currentSeason: string[];
  gamePhase: 'playing' | 'seasonResolve' | 'death' | 'gameOver';
  cameraTarget: THREE.Vector3;
}

// ============================================================================
// GRAPHICS & RENDERING
// ============================================================================

let canvas: HTMLCanvasElement;
let scene: SceneManager;
let world: WorldEnvironment;
let gameState: GameState;
let commanders3d: Map<string, Commander3D> = new Map();

// Sacred geometry in the world
let tesseract: THREE.Mesh;
let fourSimplex: THREE.Mesh;
let platonicSolids: THREE.Mesh[] = [];

// ============================================================================
// INITIALIZATION
// ============================================================================

function init(): void {
  // Setup canvas
  canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'gameCanvas';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    document.body.appendChild(canvas);
  }

  try {
    // Initialize graphics
    scene = new SceneManager(canvas);
    world = new WorldEnvironment(scene.scene);

    // Initialize game state
    gameState = {
      commanders: generateStartingCommanders(),
      controllerPosition: new THREE.Vector3(0, 0, 0),
      worldMorale: 0.6,
      worldApproval: 0.6,
      age: 0,
      year: 1,
      legacy: 0,
      currentSeason: [],
      gamePhase: 'playing',
      cameraTarget: new THREE.Vector3(0, 10, 0),
    };

    // Create 3D representations
    spawnCommanders();
    spawnSacredGeometry();

    // Setup UI
    setupUI();

    console.log('✓ Game initialized successfully');
    console.log(`✓ Commanders: ${gameState.commanders.length}`);
    console.log(`✓ Sacred geometry spawned`);

    // Start render loop
    animate();
  } catch (error) {
    console.error('Fatal error during initialization:', error);
    document.body.innerHTML = `<pre style="color: #f0dfab; background: #0a1a0d; padding: 20px;">
ERROR: Failed to initialize game

${error instanceof Error ? error.message : String(error)}

Please check the browser console for details.
    </pre>`;
  }
}

function generateStartingCommanders(): Commander[] {
  const names = ['Vex', 'Thorne', 'Lyra', 'Kael', 'Mara'];
  return names.slice(0, 4).map((name, i) => ({
    id: `cmd-${i}`,
    name,
    morale: 0.5 + Math.random() * 0.3,
    approval: 0.5 + Math.random() * 0.3,
    disobedience: Math.random() * 0.3,
  }));
}

function spawnCommanders(): void {
  for (let i = 0; i < gameState.commanders.length; i++) {
    const cmd = gameState.commanders[i];
    const angle = (i / gameState.commanders.length) * Math.PI * 2;
    const radius = 5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const cmd3d = new Commander3D(x, z, cmd.name);
    commanders3d.set(cmd.id, cmd3d);
    scene.scene.add(cmd3d.mesh);
    cmd.object3d = cmd3d;
  }
}

function spawnSacredGeometry(): void {
  // Tesseract (4D hypercube) at the world center
  const tesseractObj = createTesseract();
  tesseract = tesseractObj.mesh as THREE.Mesh;
  tesseract.position.set(0, 5, 0);
  scene.scene.add(tesseract);

  // 4-simplex (hyper-tetrahedron) orbiting above
  const simplexObj = create4Simplex();
  fourSimplex = simplexObj.mesh as THREE.Mesh;
  fourSimplex.position.set(0, 12, 0);
  scene.scene.add(fourSimplex);

  // Ring of Platonic solids representing different aspects
  const solidTypes: Array<'tetra' | 'cube' | 'octa' | 'dodeca' | 'icosa' | 'sphere'> = [
    'tetra',
    'cube',
    'octa',
    'dodeca',
    'icosa',
    'sphere',
  ];

  for (let i = 0; i < solidTypes.length; i++) {
    const solid = createPlatonicSolid(solidTypes[i]);
    const angle = (i / solidTypes.length) * Math.PI * 2;
    const radius = 15;
    solid.mesh.position.set(Math.cos(angle) * radius, 3, Math.sin(angle) * radius);
    platonicSolids.push(solid.mesh as THREE.Mesh);
    scene.scene.add(solid.mesh);
  }
}

// ============================================================================
// GAME LOGIC
// ============================================================================

function updateGameState(): void {
  // Update commanders
  for (const cmd of gameState.commanders) {
    // Morale fluctuates naturally
    cmd.morale += (Math.random() - 0.5) * 0.05;
    cmd.morale = Math.max(0, Math.min(1, cmd.morale));

    // Approval influenced by cascade rules
    if (cmd.approval > 0.7) {
      cmd.disobedience = Math.max(0, cmd.disobedience - 0.02);
    } else if (cmd.approval < 0.3) {
      cmd.disobedience = Math.min(1, cmd.disobedience + 0.03);
    }

    // Update 3D representation
    if (cmd.object3d) {
      cmd.object3d.updateState(cmd.morale, cmd.approval, cmd.disobedience);
    }
  }

  // Calculate world state from commanders
  gameState.worldMorale = gameState.commanders.reduce((sum, c) => sum + c.morale, 0) / gameState.commanders.length;
  gameState.worldApproval = gameState.commanders.reduce((sum, c) => sum + c.approval, 0) / gameState.commanders.length;

  // Update scene lighting and mood
  scene.updateMoodLighting(gameState.worldMorale, gameState.worldApproval);
  world.updateMoodscape(gameState.worldMorale, gameState.worldApproval);

  // Age advancement
  gameState.age += 1 / 60; // Advance age per frame (1 year = 60 frames at 60fps)
  if (gameState.age >= 1) {
    gameState.age = 0;
    gameState.year += 1;
  }
}

function updateSacredGeometry(): void {
  // Tesseract responds to global morale
  tesseract.rotation.x += gameState.worldMorale * 0.0005;
  tesseract.rotation.y += gameState.worldMorale * 0.001;
  tesseract.scale.set(1 + gameState.worldApproval * 0.2, 1 + gameState.worldApproval * 0.2, 1 + gameState.worldApproval * 0.2);

  // 4-simplex responds to approval and legacy
  fourSimplex.rotation.y += gameState.worldApproval * 0.0008;
  fourSimplex.position.y = 12 + Math.sin(Date.now() * 0.0005 + gameState.legacy) * 2;

  // Platonic solids orbit and respond to game state
  for (let i = 0; i < platonicSolids.length; i++) {
    const solid = platonicSolids[i];
    const angle = (i / platonicSolids.length) * Math.PI * 2 + Date.now() * 0.0001;
    const radius = 15 + gameState.worldMorale * 3;

    solid.position.x = Math.cos(angle) * radius;
    solid.position.z = Math.sin(angle) * radius;
    solid.rotation.x += 0.001;
    solid.rotation.y += 0.002;

    // Scale with morale
    solid.scale.set(1 + gameState.worldMorale * 0.3, 1 + gameState.worldMorale * 0.3, 1 + gameState.worldMorale * 0.3);
  }
}

// ============================================================================
// INPUT & INTERACTION
// ============================================================================

function setupUI(): void {
  // Create HUD overlay
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.style.cssText = `
    position: fixed;
    top: 10px;
    left: 10px;
    color: #f0dfab;
    font-family: monospace;
    background: rgba(0, 0, 0, 0.7);
    padding: 10px;
    border: 2px solid #2a8f5e;
    max-width: 300px;
  `;
  document.body.appendChild(hud);

  // Create right-side panel for commander info
  const panel = document.createElement('div');
  panel.id = 'commander-panel';
  panel.style.cssText = `
    position: fixed;
    right: 10px;
    top: 10px;
    color: #f0dfab;
    font-family: monospace;
    background: rgba(0, 0, 0, 0.8);
    padding: 15px;
    border: 2px solid #2a8f5e;
    max-width: 250px;
    max-height: 400px;
    overflow-y: auto;
  `;
  document.body.appendChild(panel);

  // Mobile touch controls
  setupTouchControls();
}

function setupTouchControls(): void {
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    // Raycast to find clicked object
    console.log('Clicked at', x, y);
  });
}

function updateHUD(): void {
  const hud = document.getElementById('hud');
  if (!hud) return;

  hud.innerHTML = `
    <strong>YEAR ${gameState.year} | AGE ${Math.floor(gameState.age * 10)}</strong><br/>
    <br/>
    World Morale: ${(gameState.worldMorale * 100).toFixed(0)}%<br/>
    World Approval: ${(gameState.worldApproval * 100).toFixed(0)}%<br/>
    Legacy: ${Math.floor(gameState.legacy)}<br/>
    <br/>
    Commanders: ${gameState.commanders.length}
  `;

  const panel = document.getElementById('commander-panel');
  if (!panel) return;

  panel.innerHTML = '<strong>Commanders</strong><br/><br/>' +
    gameState.commanders
      .map((cmd) => `
        <div style="margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid #2a8f5e;">
          <strong>${cmd.name}</strong><br/>
          Morale: ${(cmd.morale * 100).toFixed(0)}%<br/>
          Approval: ${(cmd.approval * 100).toFixed(0)}%<br/>
          Disobedience: ${(cmd.disobedience * 100).toFixed(0)}%
        </div>
      `)
      .join('');
}

// ============================================================================
// RENDER LOOP
// ============================================================================

function animate(): void {
  requestAnimationFrame(animate);

  updateGameState();
  updateSacredGeometry();
  updateHUD();

  scene.render();
}

// ============================================================================
// START
// ============================================================================

window.addEventListener('load', init);
