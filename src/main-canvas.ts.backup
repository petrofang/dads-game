import './style.css';
import { ChiptuneSynth } from './audio/synth';
import { PRNG } from './sim/prng';
import { calculateTileDepth, renderTile2_75D, renderShadow2_75D, applyDepthShading } from './graphics/renderer-2_75d';

type Terrain = 'meadow' | 'forest' | 'field' | 'ruin' | 'ridge' | 'water';
type CommanderClass = 'Vanguard' | 'Tactician' | 'Warden' | 'Arcanist' | 'Broker' | 'Ranger';
type Personality = 'steady' | 'reckless' | 'careful' | 'proud' | 'empathetic' | 'cold';
type OrderType = 'hold' | 'patrol' | 'raid' | 'trade' | 'inspire';
type Perk = 'IronDiscipline' | 'Quartermaster' | 'Diplomat' | 'Populist' | 'Firebrand' | 'Caretaker';
type Ability = 'Brace' | 'Ambush' | 'Volley' | 'Ward' | 'Bargain' | 'Rally';
type GearItem = 'None' | 'Bronze' | 'Iron' | 'Silk' | 'Relic';
type GeometryForm = 'tetra' | 'cube' | 'octa' | 'dodeca' | 'icosa' | 'sphere' | 'line';

interface Tile {
  x: number;
  y: number;
  terrain: Terrain;
  seen: boolean;
  tone: number;
}

interface Faction {
  id: string;
  name: string;
  relation: number;
  influence: number;
  color: string;
}

interface Village {
  id: string;
  name: string;
  x: number;
  y: number;
  factionId: string;
  population: number;
  economy: { grain: number; timber: number; arcana: number };
}

interface Commander {
  id: string;
  name: string;
  class: CommanderClass;
  personality: Personality;
  traits: string[];
  abilities: Ability[];
  perks: Perk[];
  stats: { command: number; tactic: number; diplomacy: number; grit: number; cunning: number };
  malleability: { gear: number; abilities: number; traits: number };
  approval: number;
  morale: number;
  preferredOrder: OrderType;
  currentOrder: OrderType;
  pawns: number;
  factionId: string | null;
  location: { x: number; y: number };
  recruitDifficulty: number;
  equipment: Record<'weapon' | 'armor' | 'trinket', GearItem>;
  controller: boolean;
  inCascade: boolean;
  age: number;
}

interface HeirChild {
  id: string;
  name: string;
  age: number;
  personality: Personality;
  potential: { command: number; tactic: number; diplomacy: number; grit: number; cunning: number };
}

interface SaveData {
  seed: number;
  year: number;
  age: number;
  heir: number;
  legacy: number;
  reputation: number;
  grain: number;
  timber: number;
  relics: number;
  cohortCap: number;
  controllerId: string;
  designatedHeirId: string | null;
  designatedHeirType: 'retainer' | 'child' | null;
  capNotified: number;
  location: { x: number; y: number };
  position: { x: number; y: number };
  factions: Faction[];
  villages: Village[];
  commanders: Commander[];
  children: HeirChild[];
  discovered: string[];
  alive: boolean;
  log: string[];
  selectedCommanderId: string | null;
  firstTime?: boolean;
  unlockedFeatures: { politics: boolean; arcana: boolean; legacy_pool: boolean };
}

interface CombatState {
  enemy: string;
  hp: number;
  maxHp: number;
  playerHp: number;
  playerMaxHp: number;
  shield: number;
  paused: boolean;
  source: string;
}

const ROWS = 54;
const COLS = 72;
const MAX_COMMANDERS = 16;
const SAVE_KEY = 'ember-atlas-command-cascade-v1';
const TILE_W = 52;
const TILE_H = 28;
const PLAYER_SPEED = 5.2;

const classPalette: Record<CommanderClass, string> = {
  Vanguard: '#f0b06e',
  Tactician: '#7ac4ff',
  Warden: '#83d7a2',
  Arcanist: '#b694ff',
  Broker: '#f497b7',
  Ranger: '#e5df8d'
};

const synth = new ChiptuneSynth();
const introTrack = new Audio(new URL('assets/intro-1min20-narration-music.mp3', document.baseURI).href);
introTrack.loop = true;
introTrack.volume = 0.35;

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing app root');

const shell = document.createElement('main');
shell.className = 'shell';

// Game board canvas - always visible and primary
const canvas = document.createElement('canvas');
canvas.width = 1440;
canvas.height = 900;
canvas.className = 'game-board';
const ctx = canvas.getContext('2d') ?? (() => {
  throw new Error('Missing canvas context');
})();

// HUD bar for panel toggles - bottom on mobile, top-right on desktop
const hudBar = document.createElement('div');
hudBar.className = 'hud-bar';
hudBar.innerHTML = `
  <button id="tab-life" class="tab-button" data-panel="life" aria-pressed="false">♥</button>
  <button id="tab-party" class="tab-button" data-panel="party" aria-pressed="false">⚔</button>
  <button id="tab-politics" class="tab-button" data-panel="politics" aria-pressed="false">👥</button>
  <button id="tab-log" class="tab-button" data-panel="log" aria-pressed="false">📜</button>
`;

// Panel: Life
const lifePanel = document.createElement('aside');
lifePanel.className = 'panel panel-life';
lifePanel.setAttribute('data-panel', 'life');
lifePanel.innerHTML = `
  <h2>Life</h2>
  <div class="panel-row"><span>Heir</span><b id="heir"></b></div>
  <div class="panel-row"><span>Age</span><b id="age"></b></div>
  <div class="panel-row"><span>Year</span><b id="year"></b></div>
  <div class="panel-row"><span>Legacy</span><b id="legacy"></b></div>
  <div class="panel-row"><span>Reputation</span><b id="reputation"></b></div>
  <div class="panel-row"><span>Cohort cap</span><b id="cohortCap"></b></div>
  <div class="panel-row"><span>Heir plan</span><b id="heirPlan"></b></div>
  <div class="life-bar"><i id="lifeBar" style="--life-percent: 100%"></i></div>
  <div class="panel-row"><span>Grain</span><b id="grain"></b></div>
  <div class="panel-row"><span>Timber</span><b id="timber"></b></div>
  <div class="panel-row"><span>Relics</span><b id="relics"></b></div>
  <div class="panel-actions">
    <button id="chooseHeir">Choose heir</button>
    <button id="rest" class="primary">Rest one year</button>
  </div>
`;

// Panel: Party  
const partyPanel = document.createElement('aside');
partyPanel.className = 'panel panel-party';
partyPanel.setAttribute('data-panel', 'party');
partyPanel.innerHTML = `
  <h2>Party <b id="commanderCount">(1/16)</b></h2>
  <div id="commanderList"></div>
  <section id="commanderDetail"></section>
`;

// Panel: Politics
const politicsPanel = document.createElement('aside');
politicsPanel.className = 'panel panel-politics';
politicsPanel.setAttribute('data-panel', 'politics');
politicsPanel.innerHTML = `
  <h2>Politics</h2>
  <div id="factionList"></div>
  <div class="panel-actions">
    <button id="runSeason" class="primary">Run season</button>
    <button id="approach">Approach</button>
    <button id="skirmish">Skirmish</button>
  </div>
`;

// Panel: Log
const logPanel = document.createElement('aside');
logPanel.className = 'panel panel-log';
logPanel.setAttribute('data-panel', 'log');
logPanel.innerHTML = `
  <h2>Campaign Log</h2>
  <div id="log"></div>
`;

// Assemble shell with game board first (it's primary)
shell.appendChild(canvas);
shell.appendChild(hudBar);
shell.appendChild(lifePanel);
shell.appendChild(partyPanel);
shell.appendChild(politicsPanel);
shell.appendChild(logPanel);

// Create modal elements (hidden by default)
const modalOverlay = document.createElement('section');
modalOverlay.id = 'modal';
modalOverlay.className = 'modal';
modalOverlay.hidden = true;
modalOverlay.innerHTML = `
  <article>
    <span class="eyebrow">MOMENT</span>
    <h2 id="modalTitle"></h2>
    <p id="modalCopy"></p>
    <div id="modalChoices"></div>
  </article>
`;

const deathOverlay = document.createElement('section');
deathOverlay.id = 'death';
deathOverlay.className = 'modal';
deathOverlay.hidden = true;
deathOverlay.innerHTML = `
  <article class="death-card">
    <span class="eyebrow">THE CONTROLLER FALLS</span>
    <h2 id="deathTitle"></h2>
    <p id="deathCopy"></p>
    <div class="death-actions">
      <button id="newHeir" class="primary">Raise the next heir</button>
    </div>
  </article>
`;

const combatOverlay = document.createElement('section');
combatOverlay.id = 'combat';
combatOverlay.className = 'modal combat-modal';
combatOverlay.hidden = true;
combatOverlay.innerHTML = `
  <article>
    <span class="eyebrow">TACTICAL ENGAGEMENT</span>
    <h2 id="combatTitle"></h2>
    <p id="combatCopy"></p>
    <div class="combat-bars">
      <div><span>Controller</span><b id="combatPlayer"></b></div>
      <div><span>Enemy</span><b id="combatEnemy"></b></div>
    </div>
    <canvas id="spellPad" width="640" height="280" aria-label="Spell casting pad"></canvas>
    <p id="spellHint">Swipe shapes to cast: triangle (tetra), square (cube), pentagon (dodeca), loop (sphere). Tap pause for tactical control.</p>
    <div class="combat-actions">
      <button id="combatPause">Pause</button>
      <button id="combatRetreat">Retreat</button>
    </div>
  </article>
`;

// Add modals to shell
shell.appendChild(modalOverlay);
shell.appendChild(deathOverlay);
shell.appendChild(combatOverlay);

// Assemble shell with game board first (it's primary)
shell.appendChild(canvas);
app.replaceChildren(shell);

const q = <T extends HTMLElement>(selector: string) => shell.querySelector<T>(selector)!;

let state = loadState();
let world = createWorld(state.seed, state.villages, state.factions);
let moveTarget: { x: number; y: number } | null = null;
let keys = new Set<string>();
let eventOpen = false;
let pulse = 0;
let previous = performance.now();
let combat: CombatState | null = null;
let gesturePath: Array<{ x: number; y: number; t: number }> = [];
let gestureStart = 0;
let asset = {
  diorama: new Image()
};
asset.diorama.src = new URL('assets/art/populous-diorama.webp', document.baseURI).href;
const spellPad = q<HTMLCanvasElement>('#spellPad');
const spellCtx = spellPad.getContext('2d') ?? (() => {
  throw new Error('Missing spell pad context');
})();

bindUi();
revealAround(state.location.x, state.location.y);
updateUi();

// Show onboarding on first playthrough
if (state.firstTime) {
  showOnboarding();
  state.firstTime = false;
  save();
}

requestAnimationFrame(frame);

function bindUi() {
  // Setup panel toggle buttons
  const tabButtons = shell.querySelectorAll<HTMLButtonElement>('.tab-button');
  const panels = new Map<string, HTMLElement>();
  
  ['life', 'party', 'politics', 'log'].forEach(name => {
    const panel = q<HTMLElement>(`.panel-${name}`);
    if (panel) panels.set(name, panel);
  });
  
  tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const panelName = btn.getAttribute('data-panel');
      if (!panelName) return;
      
      const isActive = btn.getAttribute('aria-pressed') === 'true';
      
      // Close all other buttons and panels
      tabButtons.forEach(b => b.setAttribute('aria-pressed', 'false'));
      panels.forEach(p => p.classList.remove('active'));
      
      // Toggle the clicked panel
      if (!isActive) {
        btn.setAttribute('aria-pressed', 'true');
        const panel = panels.get(panelName);
        if (panel) panel.classList.add('active');
      }
    });
  });

  // Core game actions
  q<HTMLButtonElement>('#rest').onclick = restYear;
  q<HTMLButtonElement>('#chooseHeir').onclick = chooseHeir;
  q<HTMLButtonElement>('#runSeason').onclick = runSeason;
  q<HTMLButtonElement>('#approach').onclick = approachLocation;
  q<HTMLButtonElement>('#skirmish').onclick = () => openCombat('field clash');
  q<HTMLButtonElement>('#newHeir').onclick = spawnHeir;
  q<HTMLButtonElement>('#combatPause').onclick = toggleCombatPause;
  q<HTMLButtonElement>('#combatRetreat').onclick = retreatCombat;
  
  // Input handling
  bindSpellPad();
  canvas.addEventListener('pointerdown', handleCanvasClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('beforeunload', save);
}

function frame(now: number) {
  const dt = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  pulse += dt;
  stepCombat(dt);
  checkFeatureUnlocks();
  if (!eventOpen && state.alive) {
    keyboardMove(dt);
    moveTowardTarget(dt);
  }
  draw();
  requestAnimationFrame(frame);
}

function onKeyDown(event: KeyboardEvent) {
  const key = event.key.toLowerCase();
  if (combat) {
    if (key === 'p') toggleCombatPause();
    if (key === 'escape') retreatCombat();
    return;
  }
  keys.add(key);
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    event.preventDefault();
  }
  if (key === 'e') approachLocation();
  if (key === 'r') runSeason();
}

function keyboardMove(dt: number) {
  let dx = 0;
  let dy = 0;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (!dx && !dy) return;
  moveTarget = null;
  const len = Math.hypot(dx, dy) || 1;
  moveController(state.position.x + (dx / len) * PLAYER_SPEED * dt, state.position.y + (dy / len) * PLAYER_SPEED * dt);
}

function handleCanvasClick(event: PointerEvent) {
  if (eventOpen || !state.alive) return;
  const rect = canvas.getBoundingClientRect();
  const mx = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const my = ((event.clientY - rect.top) / rect.height) * canvas.height;
  let nearest: Tile | null = null;
  let nearestScore = Infinity;
  for (const tile of world.tiles.flat()) {
    if (!tile.seen) continue;
    const point = tilePoint(tile.x, tile.y);
    const score = Math.abs(point.x - mx) / TILE_W + Math.abs(point.y - my) / TILE_H;
    if (score < nearestScore) {
      nearest = tile;
      nearestScore = score;
    }
  }
  if (!nearest || nearestScore > 1.2) return;
  moveTarget = { x: nearest.x, y: nearest.y };
}

function moveTowardTarget(dt: number) {
  if (!moveTarget) return;
  const dx = moveTarget.x - state.position.x;
  const dy = moveTarget.y - state.position.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.08) {
    moveTarget = null;
    return;
  }
  const step = Math.min(dist, PLAYER_SPEED * dt);
  moveController(state.position.x + (dx / dist) * step, state.position.y + (dy / dist) * step);
}

function moveController(nextX: number, nextY: number) {
  const x = clamp(nextX, 0, COLS - 1);
  const y = clamp(nextY, 0, ROWS - 1);
  const tile = world.tiles[Math.round(y)]?.[Math.round(x)];
  if (!tile || !passable(tile)) {
    moveTarget = null;
    return;
  }
  state.position = { x, y };
  syncControllerCell();
}

function syncControllerCell() {
  const x = Math.round(state.position.x);
  const y = Math.round(state.position.y);
  if (state.location.x === x && state.location.y === y) return;
  state.location = { x, y };
  const tile = world.tiles[y]?.[x];
  if (!tile) return;
  revealAround(x, y);
  if (!state.discovered.includes(`${x},${y}`)) {
    state.discovered.push(`${x},${y}`);
    onDiscover(tile);
  }
  const controller = getController();
  controller.location = { x, y };
  updateUi();
  save();
}

function onDiscover(tile: Tile) {
  if (tile.terrain === 'forest') state.timber += 1;
  if (tile.terrain === 'field') state.grain += 1;
  if (tile.terrain === 'ruin') {
    state.relics += 1;
    state.legacy += 6;
    addLog('A ruin yielded a relic and old tactical notes.');
    synth.dieRoll();
  }
  state.reputation += 1;
  state.legacy += 0.8;
  maybeExpandCohortCap();
}

function restYear() {
  if (eventOpen || !state.alive) return;
  state.year += 1;
  state.age += 1;
  state.commanders.forEach((commander) => {
    if (commander.controller || commander.inCascade) commander.age += 1;
  });
  state.children.forEach((child) => {
    child.age += 1;
  });
  state.children = state.children.filter((child) => child.age < 62);
  state.grain = Math.max(0, state.grain - Math.max(1, Math.floor(controlled().length / 4)));
  if (state.grain === 0) {
    state.reputation = Math.max(0, state.reputation - 3);
    controlled().forEach((commander) => {
      commander.morale = clamp(commander.morale - 8, 0, 100);
      commander.approval = clamp(commander.approval - 6, 0, 100);
    });
    addLog('Supply stress reduced morale across the cascade.');
  } else {
    controlled().forEach((commander) => {
      commander.morale = clamp(commander.morale + 4, 0, 100);
    });
  }
  const illnessChance = 0.01 + Math.max(0, state.age - 45) * 0.01;
  const roll = new PRNG(state.seed + state.year * 29 + state.heir * 97).next();
  if (state.age >= 70 || roll < illnessChance) {
    killController(state.age >= 70 ? 'A full life ends.' : 'Illness took the controller.');
  } else {
    if (!state.designatedHeirId && state.age >= 50) {
      addLog('Your court urges you to designate an heir.');
    }
    addLog(`Year ${state.year}: the command survives.`);
  }
  updateUi();
  save();
}

function runSeason() {
  if (eventOpen || !state.alive) return;
  const controller = getController();
  const roster = controlled().filter((commander) => !commander.controller);
  if (roster.length === 0) {
    addLog('No commanders available: recruit first.');
    updateUi();
    return;
  }
  const prng = new PRNG(state.seed + state.year * 11 + state.legacy * 7 + state.reputation);
  
  let disobeyCount = 0;
  roster.forEach((commander) => {
    const obeyed = resolveCommanderTurn(commander, controller, prng);
    if (!obeyed) disobeyCount++;
  });
  
  applyFactionDrift(prng);
  state.legacy += roster.length * 0.6;
  state.reputation = clamp(state.reputation, 0, 200);
  maybeExpandCohortCap();
  
  let message = `Season Y${state.year}: ${roster.length} commander${roster.length !== 1 ? 's' : ''}`;
  if (disobeyCount > 0) {
    message += ` · ${disobeyCount} defied orders`;
  }
  message += ` · Legacy now ${Math.floor(state.legacy)}`;
  addLog(message);
  
  state.year += 1;
  updateUi();
  save();
}

function resolveCommanderTurn(commander: Commander, controller: Commander, prng: PRNG) {
  const factionBonus = commander.factionId
    ? (state.factions.find((faction) => faction.id === commander.factionId)?.relation ?? 0) / 100
    : 0.15;
  let obedience = commander.approval * 0.005 + commander.morale * 0.004 + controller.stats.command * 0.002 + factionBonus;
  if (commander.perks.includes('IronDiscipline')) obedience += 0.2;
  if (commander.perks.includes('Firebrand')) obedience -= 0.08;
  if (commander.personality === 'proud') obedience -= 0.07;
  if (commander.personality === 'steady') obedience += 0.06;
  obedience = clamp(obedience, 0.05, 0.95);

  const obeys = prng.next() < obedience;
  const order = obeys ? commander.currentOrder : commander.preferredOrder;
  if (!obeys) {
    addLog(`${commander.name} ignored orders and chose ${order}.`);
    commander.approval = clamp(commander.approval - 6, 0, 100);
    if (commander.malleability.gear < 55) randomGearShift(commander, prng);
  } else {
    commander.approval = clamp(commander.approval + 2, 0, 100);
  }

  let pawnDelta = 0;
  let approvalDelta = 0;
  let moraleDelta = 0;
  let grainDelta = 0;
  let timberDelta = 0;
  let repDelta = 0;
  switch (order) {
    case 'hold':
      pawnDelta = prng.nextInt(-1, 2);
      approvalDelta = 1;
      moraleDelta = 2;
      break;
    case 'patrol':
      pawnDelta = prng.nextInt(-2, 3);
      approvalDelta = 0;
      moraleDelta = 1;
      repDelta = 2;
      break;
    case 'raid':
      pawnDelta = prng.nextInt(-5, 2) + Math.floor((commander.stats.grit + commander.stats.tactic - 120) / 20);
      approvalDelta = commander.personality === 'reckless' ? 3 : -2;
      moraleDelta = pawnDelta > -2 ? 3 : -4;
      grainDelta = prng.nextInt(0, 3);
      timberDelta = prng.nextInt(0, 2);
      repDelta = -2;
      break;
    case 'trade':
      pawnDelta = 0;
      grainDelta = 2 + Math.floor(commander.stats.diplomacy / 30);
      timberDelta = 1 + Math.floor(commander.stats.cunning / 40);
      approvalDelta = commander.personality === 'careful' ? 2 : 0;
      moraleDelta = 1;
      repDelta = 2;
      break;
    case 'inspire':
      pawnDelta = prng.nextInt(-1, 1);
      approvalDelta = 2 + Math.floor(controller.stats.command / 50);
      moraleDelta = 4;
      repDelta = 1;
      break;
  }

  if (commander.perks.includes('Quartermaster')) grainDelta += 1;
  if (commander.perks.includes('Diplomat')) repDelta += 2;
  if (commander.perks.includes('Populist') && state.reputation > 60) approvalDelta += 2;
  if (commander.perks.includes('Caretaker')) pawnDelta += 1;
  if (commander.perks.includes('Firebrand') && !obeys) moraleDelta += 3;

  commander.pawns = clamp(commander.pawns + pawnDelta, 4, 240);
  commander.approval = clamp(commander.approval + approvalDelta + pawnFeedback(commander), 0, 100);
  commander.morale = clamp(commander.morale + moraleDelta + pawnMoraleFeedback(commander), 0, 100);
  state.grain = Math.max(0, state.grain + grainDelta);
  state.timber = Math.max(0, state.timber + timberDelta);
  state.reputation = Math.max(0, state.reputation + repDelta);
  if (commander.currentOrder === 'raid' && commander.pawns < 18) commander.approval = clamp(commander.approval - 4, 0, 100);
  return obeys;
}

function pawnFeedback(commander: Commander) {
  if (commander.pawns < 15) return -3;
  if (commander.pawns > 90) return 2;
  return 0;
}

function pawnMoraleFeedback(commander: Commander) {
  if (commander.pawns < 20) return -2;
  if (commander.pawns > 120) return 1;
  return 0;
}

function randomGearShift(commander: Commander, prng: PRNG) {
  const slot = ['weapon', 'armor', 'trinket'][prng.nextInt(0, 2)] as 'weapon' | 'armor' | 'trinket';
  const items: GearItem[] = ['Bronze', 'Iron', 'Silk', 'Relic', 'None'];
  commander.equipment[slot] = items[prng.nextInt(0, items.length - 1)];
}

function applyFactionDrift(prng: PRNG) {
  state.factions.forEach((faction) => {
    const delta = prng.nextInt(-4, 4);
    faction.relation = clamp(faction.relation + delta, -100, 100);
    faction.influence = clamp(faction.influence + prng.nextInt(-2, 2), 0, 100);
  });
}

function approachLocation() {
  if (eventOpen || !state.alive) return;
  const village = villageAt(state.location.x, state.location.y);
  if (village) {
    openVillageMoment(village);
    return;
  }
  const candidate = recruitableAt(state.location.x, state.location.y);
  if (candidate) {
    openRecruitMoment(candidate);
    return;
  }
  const tile = world.tiles[state.location.y][state.location.x];
  openModal('Open road', terrainDescription(tile), [
    { label: 'Scout for talent', detail: 'Chance to reveal roaming commanders', run: () => revealRoamers() },
    { label: 'Mark this corridor', detail: '+2 legacy', run: () => { state.legacy += 2; addLog('The corridor is now in your campaign memory.'); } }
  ]);
}

function openVillageMoment(village: Village) {
  const relation = state.factions.find((faction) => faction.id === village.factionId)?.relation ?? 0;
  openModal(
    village.name,
    `${village.name} belongs to ${factionName(village.factionId)}. Faction relation: ${relation >= 0 ? '+' : ''}${relation}.`,
    [
      {
        label: 'Broker diplomacy',
        detail: 'Use grain to improve faction relation',
        run: () => {
          if (state.grain < 2) return addLog('Need 2 grain for a formal approach.');
          state.grain -= 2;
          adjustFaction(village.factionId, 8);
          state.reputation += 2;
          addLog(`Diplomatic gains in ${village.name}.`);
        }
      },
      {
        label: 'Request command posting',
        detail: 'Chance to recruit a faction commander',
        run: () => {
          const candidate = state.commanders.find(
            (commander) =>
              !isControlled(commander.id) &&
              commander.factionId === village.factionId &&
              commander.location.x === village.x &&
              commander.location.y === village.y
          );
          if (!candidate) return addLog('No commander available for transfer.');
          attemptRecruit(candidate, 8);
        }
      },
      {
        label: 'Supply exchange',
        detail: '-1 timber +3 grain +1 legacy',
        run: () => {
          if (state.timber < 1) return addLog('Need 1 timber for exchange.');
          state.timber -= 1;
          state.grain += 3;
          state.legacy += 1;
          addLog(`${village.name} opened storehouses.`);
        }
      }
    ]
  );
}

function openRecruitMoment(commander: Commander) {
  const cap = currentCohortCap();
  if (controlled().length >= cap) {
    addLog(`Cohort cap reached (${cap}). Gain clout (legacy/reputation/exploration) to unlock another slot.`);
    return;
  }
  const chance = recruitmentChance(commander, 0);
  openModal(
    commander.name,
    `${commander.class} · ${commander.personality}. Approval gate is social and political. Recruit chance: ${Math.floor(chance * 100)}%.`,
    [
      {
        label: 'Recruit to cascade',
        detail: 'Consumes 2 reputation',
        run: () => {
          if (controlled().length >= currentCohortCap()) return addLog(`Cohort cap reached (${currentCohortCap()}).`);
          if (state.reputation < 2) return addLog('Need at least 2 reputation.');
          state.reputation -= 2;
          attemptRecruit(commander, 0);
        }
      },
      {
        label: 'Offer a command trial',
        detail: '-1 grain, improves chance',
        run: () => {
          if (state.grain < 1) return addLog('Need one grain for a trial feast.');
          state.grain -= 1;
          attemptRecruit(commander, 14);
        }
      },
      {
        label: 'Leave for now',
        detail: 'No cost',
        run: () => addLog(`You left ${commander.name} uncommitted.`)
      }
    ]
  );
}

function attemptRecruit(commander: Commander, bonus: number) {
  if (controlled().length >= currentCohortCap()) {
    addLog(`Cohort cap reached (${currentCohortCap()}).`);
    return;
  }
  const chance = recruitmentChance(commander, bonus);
  const prng = new PRNG(state.seed + state.year * 13 + commander.pawns * 5 + state.reputation);
  if (prng.next() <= chance) {
    commander.inCascade = true;
    commander.approval = clamp(commander.approval + 12, 0, 100);
    commander.morale = clamp(commander.morale + 8, 0, 100);
    addLog(`${commander.name} joined your command cascade.`);
    state.legacy += 5;
    synth.click();
  } else {
    commander.approval = clamp(commander.approval - 5, 0, 100);
    if (commander.factionId) adjustFaction(commander.factionId, -5);
    addLog(`${commander.name} refused the offer.`);
  }
}

function recruitmentChance(commander: Commander, bonus: number) {
  const controller = getController();
  const factionRelation = commander.factionId
    ? state.factions.find((faction) => faction.id === commander.factionId)?.relation ?? 0
    : 15;
  const social = controller.stats.diplomacy * 0.7 + state.reputation * 0.45 + factionRelation * 0.4 + bonus;
  const network = controlled().reduce((sum, peer) => sum + (peer.personality === commander.personality ? 2 : 0), 0);
  const score = social + network - commander.recruitDifficulty;
  return clamp(score / 120, 0.04, 0.92);
}

function revealRoamers() {
  if (controlled().length >= currentCohortCap()) {
    addLog(`Your roster is full at ${currentCohortCap()}. Increase clout to unlock more slots.`);
    return;
  }
  const roamers = state.commanders.filter((commander) => !isControlled(commander.id) && commander.factionId === null);
  if (roamers.length === 0) return addLog('No free commanders left to reveal.');
  const prng = new PRNG(state.seed + state.year * 41 + state.reputation * 3);
  const revealCount = Math.min(2, roamers.length);
  for (let i = 0; i < revealCount; i += 1) {
    const selected = roamers[prng.nextInt(0, roamers.length - 1)];
    selected.location = { x: state.location.x + prng.nextInt(-2, 2), y: state.location.y + prng.nextInt(-2, 2) };
    selected.location.x = clamp(selected.location.x, 0, COLS - 1);
    selected.location.y = clamp(selected.location.y, 0, ROWS - 1);
    revealAround(selected.location.x, selected.location.y);
    addLog(`Rumor placed ${selected.name} nearby.`);
  }
}

function bindSpellPad() {
  const point = (event: PointerEvent) => {
    const rect = spellPad.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * spellPad.width,
      y: ((event.clientY - rect.top) / rect.height) * spellPad.height,
      t: performance.now()
    };
  };
  spellPad.addEventListener('pointerdown', (event) => {
    if (!combat) return;
    gesturePath = [point(event)];
    gestureStart = performance.now();
    spellPad.setPointerCapture(event.pointerId);
    drawSpellPad();
  });
  spellPad.addEventListener('pointermove', (event) => {
    if (!combat || gesturePath.length === 0) return;
    gesturePath.push(point(event));
    drawSpellPad();
  });
  spellPad.addEventListener('pointerup', (event) => {
    if (!combat || gesturePath.length === 0) return;
    gesturePath.push(point(event));
    castGesture();
    gesturePath = [];
    drawSpellPad();
  });
}

function openCombat(source: string) {
  if (eventOpen || !state.alive || combat) return;
  const base = 55 + state.year * 8 + Math.floor(state.legacy / 3);
  combat = {
    enemy: `Hostile cohort (${source})`,
    hp: base,
    maxHp: base,
    playerHp: 120 + Math.floor(controlled().length * 8) + Math.floor(state.legacy / 2),
    playerMaxHp: 120 + Math.floor(controlled().length * 8) + Math.floor(state.legacy / 2),
    shield: 0,
    paused: false,
    source
  };
  eventOpen = true;
  q('#combat').hidden = false;
  q('#combatTitle').textContent = combat.enemy;
  q('#combatCopy').textContent = 'Cast sacred geometry with touch gestures. Real-time runs unless paused.';
  q('#combatPause').textContent = 'Pause';
  drawSpellPad();
  updateCombatUi();
}

function updateCombatUi() {
  if (!combat) return;
  q('#combatPlayer').textContent = `${Math.max(0, Math.floor(combat.playerHp))} / ${combat.playerMaxHp}`;
  q('#combatEnemy').textContent = `${Math.max(0, Math.floor(combat.hp))} / ${combat.maxHp}`;
}

function stepCombat(dt: number) {
  if (!combat || combat.paused) return;
  const pressure = 4 + state.year * 0.6;
  const mitigated = Math.max(0.5, pressure - combat.shield);
  combat.playerHp -= mitigated * dt;
  combat.shield = Math.max(0, combat.shield - dt * 1.8);
  if (combat.playerHp <= 0) {
    addLog('Skirmish lost. Your line survives, but prestige faltered.');
    state.reputation = Math.max(0, state.reputation - 5);
    state.legacy = Math.max(0, state.legacy - 2);
    closeCombat();
    return;
  }
  updateCombatUi();
}

function toggleCombatPause() {
  if (!combat) return;
  combat.paused = !combat.paused;
  q('#combatPause').textContent = combat.paused ? 'Resume' : 'Pause';
  q('#combatCopy').textContent = combat.paused
    ? 'Tactical pause active. Plan your next geometry and release when ready.'
    : 'Real-time active. Enemy pressure resumes.';
}

function retreatCombat() {
  if (!combat) return;
  addLog('You withdrew from combat and regrouped.');
  state.reputation = Math.max(0, state.reputation - 2);
  closeCombat();
}

function closeCombat() {
  combat = null;
  eventOpen = false;
  q('#combat').hidden = true;
  gesturePath = [];
  updateUi();
  save();
}

function castGesture() {
  if (!combat || gesturePath.length < 2) return;
  const duration = Math.max(60, performance.now() - gestureStart);
  const trace = simplifyGesture(gesturePath);
  const form = classifyGeometry(trace);
  const power = gesturePower(trace, duration);
  resolveSpell(form, power);
  updateCombatUi();
  if (combat.hp <= 0) {
    addLog(`Victory in ${combat.source}.`);
    state.reputation += 6;
    state.legacy += 8;
    if (Math.random() < 0.25) state.relics += 1;
    maybeExpandCohortCap();
    closeCombat();
  }
}

function simplifyGesture(points: Array<{ x: number; y: number; t: number }>) {
  const stride = Math.max(1, Math.floor(points.length / 18));
  const sampled: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < points.length; i += stride) sampled.push({ x: points[i].x, y: points[i].y });
  const last = points[points.length - 1];
  sampled.push({ x: last.x, y: last.y });
  return sampled;
}

function classifyGeometry(points: Array<{ x: number; y: number }>): GeometryForm {
  if (points.length < 3) return 'line';
  const start = points[0];
  const end = points[points.length - 1];
  const closed = Math.hypot(end.x - start.x, end.y - start.y) < 70;
  let corners = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const c = points[i + 1];
    const ang = Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x));
    const turn = Math.min(ang, Math.PI * 2 - ang);
    if (turn > 0.8) corners += 1;
  }
  const unlocked = geometryUnlocks();
  if (closed && corners >= 8 && unlocked.includes('sphere')) return 'sphere';
  if (closed && corners >= 6 && unlocked.includes('icosa')) return 'icosa';
  if (closed && corners >= 5 && unlocked.includes('dodeca')) return 'dodeca';
  if (closed && corners >= 4 && unlocked.includes('cube')) return 'cube';
  if (closed && corners >= 3 && unlocked.includes('tetra')) return 'tetra';
  if (corners >= 2 && unlocked.includes('octa')) return 'octa';
  return 'line';
}

function geometryUnlocks() {
  const forms: GeometryForm[] = ['tetra', 'cube'];
  if (state.legacy >= 20) forms.push('octa');
  if (state.legacy >= 45) forms.push('dodeca');
  if (state.legacy >= 75) forms.push('icosa');
  if (state.legacy >= 110) forms.push('sphere');
  return forms;
}

function gesturePower(points: Array<{ x: number; y: number }>, durationMs: number) {
  let distance = 0;
  for (let i = 1; i < points.length; i += 1) {
    distance += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  const speed = distance / Math.max(140, durationMs);
  const curvature = Math.min(2.4, points.length / 10);
  return Math.max(0.8, Math.min(6, speed * 1.8 + curvature));
}

function resolveSpell(form: GeometryForm, power: number) {
  if (!combat) return;
  let damage = 4 + power * 2;
  let note = '';
  if (form === 'tetra') {
    damage *= 1.5;
    note = 'Tetra Sunder';
  } else if (form === 'cube') {
    combat.shield = Math.min(10, combat.shield + 3 + power * 0.5);
    damage *= 1.1;
    note = 'Cube Ward';
  } else if (form === 'octa') {
    damage *= 1.9;
    note = 'Octa Rift';
  } else if (form === 'dodeca') {
    damage *= 2.4;
    state.reputation += 1;
    note = 'Dodeca Prism';
  } else if (form === 'icosa') {
    damage *= 2.9;
    combat.shield = Math.min(10, combat.shield + 1);
    note = 'Icosa Storm';
  } else if (form === 'sphere') {
    damage *= 3.8;
    combat.shield = Math.min(10, combat.shield + 3);
    note = 'Sphere Nova';
  } else {
    note = 'Line Bolt';
  }
  combat.hp -= damage;
  q('#combatCopy').textContent = `${note}: ${Math.round(damage)} impact.`;
}

function drawSpellPad() {
  spellCtx.clearRect(0, 0, spellPad.width, spellPad.height);
  const g = spellCtx.createLinearGradient(0, 0, spellPad.width, spellPad.height);
  g.addColorStop(0, '#0f1b2b');
  g.addColorStop(1, '#1b1326');
  spellCtx.fillStyle = g;
  spellCtx.fillRect(0, 0, spellPad.width, spellPad.height);
  spellCtx.strokeStyle = '#5daea2aa';
  spellCtx.lineWidth = 1;
  spellCtx.strokeRect(4, 4, spellPad.width - 8, spellPad.height - 8);
  if (gesturePath.length > 1) {
    spellCtx.strokeStyle = '#f0d496';
    spellCtx.lineWidth = 4;
    spellCtx.beginPath();
    spellCtx.moveTo(gesturePath[0].x, gesturePath[0].y);
    for (let i = 1; i < gesturePath.length; i += 1) spellCtx.lineTo(gesturePath[i].x, gesturePath[i].y);
    spellCtx.stroke();
  }
}

function chooseHeir() {
  if (eventOpen || !state.alive) return;
  const retainers = controlled()
    .filter((commander) => !commander.controller && commander.age <= 60)
    .sort((a, b) => b.stats.command + b.stats.tactic - (a.stats.command + a.stats.tactic));
  const children = state.children.filter((child) => child.age >= 14);
  if (retainers.length === 0 && children.length === 0) {
    addLog('No valid heirs yet. Keep the line alive a few more years.');
    return;
  }
  const options: { label: string; detail: string; run: () => void }[] = [];
  retainers.slice(0, 5).forEach((retainer) => {
    options.push({
      label: `Retainer: ${retainer.name}`,
      detail: `Age ${retainer.age} · ${retainer.class} · Command ${retainer.stats.command}`,
      run: () => {
        state.designatedHeirId = retainer.id;
        state.designatedHeirType = 'retainer';
        addLog(`${retainer.name} is now designated heir.`);
      }
    });
  });
  children.slice(0, 5).forEach((child) => {
    options.push({
      label: `Child: ${child.name}`,
      detail: `Age ${child.age} · ${child.personality} · Potential ${Math.floor((child.potential.command + child.potential.tactic) / 2)}`,
      run: () => {
        state.designatedHeirId = child.id;
        state.designatedHeirType = 'child';
        addLog(`${child.name} is now designated heir.`);
      }
    });
  });
  options.push({
    label: 'Clear heir plan',
    detail: 'Return to automatic succession',
    run: () => {
      state.designatedHeirId = null;
      state.designatedHeirType = null;
      addLog('Heir designation cleared.');
    }
  });
  openModal('Choose heir', 'Set succession before death. Retainers keep battlefield continuity; children inherit blended bloodline stats.', options);
}

function heirPlanLabel() {
  if (!state.designatedHeirId || !state.designatedHeirType) return 'None';
  if (state.designatedHeirType === 'retainer') {
    return state.commanders.find((commander) => commander.id === state.designatedHeirId)?.name ?? 'Unknown';
  }
  return state.children.find((child) => child.id === state.designatedHeirId)?.name ?? 'Unknown';
}

function ensureHeirPlan() {
  if (state.designatedHeirId && state.designatedHeirType) return;
  const fallbackRetainer = controlled()
    .filter((commander) => !commander.controller && commander.age <= 62)
    .sort((a, b) => b.stats.command + b.stats.tactic - (a.stats.command + a.stats.tactic))[0];
  if (fallbackRetainer) {
    state.designatedHeirId = fallbackRetainer.id;
    state.designatedHeirType = 'retainer';
    addLog(`Succession defaulted to ${fallbackRetainer.name}.`);
    return;
  }
  const fallbackChild = state.children.filter((child) => child.age >= 14).sort((a, b) => b.age - a.age)[0];
  if (fallbackChild) {
    state.designatedHeirId = fallbackChild.id;
    state.designatedHeirType = 'child';
    addLog(`Succession defaulted to child ${fallbackChild.name}.`);
  }
}

function resolveHeir(fallen: Commander) {
  const oldControllerId = fallen.id;
  fallen.controller = false;
  fallen.inCascade = false;
  fallen.approval = clamp(fallen.approval - 20, 0, 100);
  const planType = state.designatedHeirType;
  const planId = state.designatedHeirId;
  if (planType === 'retainer' && planId) {
    const retainer = state.commanders.find((commander) => commander.id === planId && commander.id !== oldControllerId);
    if (retainer) {
      retainer.controller = true;
      retainer.inCascade = true;
      retainer.factionId = null;
      retainer.approval = clamp(retainer.approval + 15, 0, 100);
      retainer.morale = clamp(retainer.morale + 10, 0, 100);
      retainer.stats.command = clamp(retainer.stats.command + Math.floor(state.legacy / 25), 20, 100);
      state.controllerId = retainer.id;
      state.selectedCommanderId = retainer.id;
      return { controller: retainer, startAge: Math.max(18, Math.min(60, retainer.age)) };
    }
  }
  if (planType === 'child' && planId) {
    const childIndex = state.children.findIndex((child) => child.id === planId);
    if (childIndex >= 0) {
      const child = state.children[childIndex];
      state.children.splice(childIndex, 1);
      const prng = new PRNG(state.seed + state.year * 137 + state.heir * 67);
      const childCommander = spawnCommander(prng, {
        id: `heir-${state.heir + 1}`,
        name: child.name,
        class: randomClass(prng),
        personality: child.personality,
        controller: true,
        inCascade: true,
        factionId: null,
        x: state.location.x,
        y: state.location.y
      });
      childCommander.stats = {
        command: clamp(Math.round((fallen.stats.command * 0.45 + child.potential.command * 0.55)), 25, 100),
        tactic: clamp(Math.round((fallen.stats.tactic * 0.45 + child.potential.tactic * 0.55)), 25, 100),
        diplomacy: clamp(Math.round((fallen.stats.diplomacy * 0.4 + child.potential.diplomacy * 0.6)), 25, 100),
        grit: clamp(Math.round((fallen.stats.grit * 0.4 + child.potential.grit * 0.6)), 25, 100),
        cunning: clamp(Math.round((fallen.stats.cunning * 0.4 + child.potential.cunning * 0.6)), 25, 100)
      };
      childCommander.approval = 78;
      childCommander.morale = 75;
      childCommander.pawns = clamp(24 + Math.floor(state.legacy / 3), 24, 80);
      childCommander.age = Math.max(18, child.age);
      state.commanders.push(childCommander);
      state.controllerId = childCommander.id;
      state.selectedCommanderId = childCommander.id;
      return { controller: childCommander, startAge: childCommander.age };
    }
  }
  const fallback = spawnCommander(new PRNG(state.seed + state.heir * 389), {
    id: `heir-${state.heir + 1}-fallback`,
    name: proceduralName(new PRNG(state.seed + state.heir * 997)),
    class: 'Tactician',
    personality: 'steady',
    controller: true,
    inCascade: true,
    factionId: null,
    x: state.location.x,
    y: state.location.y
  });
  state.commanders.push(fallback);
  state.controllerId = fallback.id;
  state.selectedCommanderId = fallback.id;
  return { controller: fallback, startAge: 18 };
}

function openModal(title: string, copy: string, choices: { label: string; detail: string; run: () => void }[]) {
  eventOpen = true;
  q('#modal').hidden = false;
  q('#modalTitle').textContent = title;
  q('#modalCopy').textContent = copy;
  const choicesNode = q('#modalChoices');
  choicesNode.replaceChildren();
  choices.forEach((choice) => {
    const button = document.createElement('button');
    button.innerHTML = `<strong>${choice.label}</strong><span>${choice.detail}</span>`;
    button.onclick = () => {
      choice.run();
      closeModal();
      updateUi();
      save();
    };
    choicesNode.append(button);
  });
}

function closeModal() {
  eventOpen = false;
  q('#modal').hidden = true;
}

function killController(reason: string) {
  ensureHeirPlan();
  state.alive = false;
  state.legacy += Math.floor(state.reputation / 2);
  q('#death').hidden = false;
  q('#deathTitle').textContent = reason;
  q('#deathCopy').textContent = `Heir ${state.heir} ended at age ${state.age}. Legacy ${Math.floor(state.legacy)} and all commander relations persist in this seed.`;
  addLog(reason);
  eventOpen = true;
}

function spawnHeir() {
  const fallen = getController();
  ensureHeirPlan();
  const inherited = resolveHeir(fallen);
  state.heir += 1;
  state.age = inherited.startAge;
  state.year += 1;
  state.alive = true;
  state.location = { x: 2, y: 10 };
  state.position = { ...state.location };
  inherited.controller.location = { ...state.location };
  inherited.controller.age = inherited.startAge;
  state.grain = Math.max(5, Math.floor(state.grain * 0.7));
  state.timber = Math.max(3, Math.floor(state.timber * 0.7));
  state.reputation = Math.max(8, Math.floor(state.reputation * 0.8));
  state.commanders.forEach((commander) => {
    if (commander.controller) return;
    commander.approval = clamp(commander.approval - 5, 0, 100);
    commander.morale = clamp(commander.morale - 3, 0, 100);
  });
  const newCap = progressionCap();
  if (newCap > state.cohortCap) {
    state.cohortCap = newCap;
    addLog(`Your family name carries farther: cohort cap increased to ${state.cohortCap}.`);
    state.capNotified = state.cohortCap;
  }
  state.designatedHeirId = null;
  state.designatedHeirType = null;
  if (state.children.length < 4) state.children.push(spawnChild(new PRNG(state.seed + state.year * 131), state.heir));
  q('#death').hidden = true;
  eventOpen = false;
  moveTarget = null;
  addLog(`Heir ${state.heir} took command: ${inherited.controller.name}.`);
  revealAround(state.location.x, state.location.y);
  updateUi();
  save();
}

function updateUi() {
  maybeExpandCohortCap();
  q('#seed').textContent = String(state.seed);
  q('#heir').textContent = String(state.heir);
  q('#age').textContent = `${state.age} / 70`;
  q('#year').textContent = String(state.year);
  q('#legacy').textContent = String(Math.floor(state.legacy));
  q('#reputation').textContent = String(Math.floor(state.reputation));
  q('#cohortCap').textContent = String(currentCohortCap());
  q('#heirPlan').textContent = heirPlanLabel();
  q('#grain').textContent = String(state.grain);
  q('#timber').textContent = String(state.timber);
  q('#relics').textContent = String(state.relics);
  q('#lifeBar').style.width = `${Math.max(0, Math.min(100, ((state.age - 18) / 52) * 100))}%`;
  q('#commanderCount').textContent = `${controlled().length} / ${currentCohortCap()}`;

  // Update panel visibility based on feature unlocks
  const politicsButton = q<HTMLButtonElement>('#tab-politics');
  if (state.unlockedFeatures.politics) {
    politicsButton.disabled = false;
    politicsButton.title = 'Politics';
  } else {
    politicsButton.disabled = true;
    politicsButton.title = 'Politics (unlock at age 10)';
  }

  renderCommanders();
  renderFactions();
  renderLog();
  renderContext();
}

function renderCommanders() {
  const list = q('#commanderList');
  list.replaceChildren();
  controlled().forEach((commander) => {
    const row = document.createElement('button');
    row.className = `commander-row${state.selectedCommanderId === commander.id ? ' active' : ''}`;
    row.style.borderColor = `${classPalette[commander.class]}88`;
    row.innerHTML = `
      <span class="name">${commander.name}${commander.controller ? ' ★' : ''}</span>
      <span class="meta">Age ${commander.age} · ${commander.class} · ${commander.pawns} pawns · A${Math.floor(commander.approval)} / M${Math.floor(commander.morale)}</span>
    `;
    row.onclick = () => {
      state.selectedCommanderId = commander.id;
      renderCommanderDetail(commander);
      save();
    };
    list.append(row);
  });
  const selected = controlled().find((commander) => commander.id === state.selectedCommanderId) ?? getController();
  renderCommanderDetail(selected);
}

function renderCommanderDetail(commander: Commander) {
  const detail = q('#commanderDetail');
  detail.innerHTML = '';
  const title = document.createElement('h3');
  title.textContent = commander.name;
  const sub = document.createElement('p');
  sub.className = 'detail-meta';
  sub.textContent = `Age ${commander.age} · ${commander.class} · ${commander.personality} · ${commander.traits.join(', ')}`;
  const stat = document.createElement('p');
  stat.className = 'detail-meta';
  stat.textContent = `Approval ${Math.floor(commander.approval)} · Morale ${Math.floor(commander.morale)} · Pawns ${commander.pawns}`;
  detail.append(title, sub, stat);

  const orderRow = document.createElement('div');
  orderRow.className = 'order-row';
  (['hold', 'patrol', 'raid', 'trade', 'inspire'] as OrderType[]).forEach((order) => {
    const button = document.createElement('button');
    button.textContent = order;
    button.disabled = commander.controller;
    if (commander.currentOrder === order) button.classList.add('active');
    button.onclick = () => {
      commander.currentOrder = order;
      updateUi();
      save();
    };
    orderRow.append(button);
  });
  detail.append(orderRow);

  const gearRow = document.createElement('div');
  gearRow.className = 'gear-row';
  (Object.keys(commander.equipment) as Array<'weapon' | 'armor' | 'trinket'>).forEach((slot) => {
    const itemButton = document.createElement('button');
    itemButton.textContent = `${slot}: ${commander.equipment[slot]}`;
    itemButton.disabled = commander.malleability.gear < 35;
    itemButton.onclick = () => {
      commander.equipment[slot] = cycleGear(commander.equipment[slot]);
      commander.approval = clamp(commander.approval - (commander.malleability.gear < 60 ? 2 : -1), 0, 100);
      updateUi();
      save();
    };
    gearRow.append(itemButton);
  });
  detail.append(gearRow);

  const perk = document.createElement('p');
  perk.className = 'detail-meta';
  perk.textContent = `Perks: ${commander.perks.join(', ')} · Preferred: ${commander.preferredOrder}`;
  detail.append(perk);
}

function renderFactions() {
  const node = q('#factionList');
  node.replaceChildren();
  state.factions.forEach((faction) => {
    const item = document.createElement('div');
    item.className = 'faction-row';
    item.innerHTML = `
      <span class="dot" style="background:${faction.color}"></span>
      <strong>${faction.name}</strong>
      <b>${faction.relation >= 0 ? '+' : ''}${Math.floor(faction.relation)}</b>
      <small>Influence ${Math.floor(faction.influence)}</small>
    `;
    node.append(item);
  });
}

function renderLog() {
  q('#log').innerHTML = state.log.slice(0, 8).map((entry) => `<p>${escapeHtml(entry)}</p>`).join('');
}

function renderContext() {
  const village = villageAt(state.location.x, state.location.y);
  if (village) {
    q('#placeTag').textContent = `VILLAGE · ${factionName(village.factionId)}`;
    q('#placeTitle').textContent = village.name;
    q('#placeCopy').textContent = `${village.population} residents · Need: ${village.economy.grain > village.economy.timber ? 'timber' : 'grain'} · Press E to negotiate`;
    return;
  }
  const recruit = recruitableAt(state.location.x, state.location.y);
  if (recruit) {
    q('#placeTag').textContent = 'ROAMING COMMANDER';
    q('#placeTitle').textContent = recruit.name;
    const full = controlled().length >= currentCohortCap();
    q('#placeCopy').textContent = full
      ? `${recruit.class} · ${recruit.personality} · Roster full (${controlled().length}/${currentCohortCap()})`
      : `${recruit.class} · ${recruit.personality} · Press E to recruit (${controlled().length}/${currentCohortCap()} slots)`;
    return;
  }
  const tile = world.tiles[state.location.y][state.location.x];
  const label: Record<Terrain, string> = {
    meadow: 'Quiet meadow',
    forest: 'Thick forest',
    field: 'Open field',
    ruin: 'Ancient ruin',
    ridge: 'Broken ridge',
    water: 'Deep water'
  };
  q('#placeTag').textContent = tile.terrain.toUpperCase();
  q('#placeTitle').textContent = label[tile.terrain];
  q('#placeCopy').textContent = terrainDescription(tile);
}

function terrainDescription(tile: Tile) {
  if (tile.terrain === 'forest') return 'Good cover and timber. Commanders with patrol or raid orders use it well.';
  if (tile.terrain === 'field') return 'Supply-rich ground. Trade orders become more profitable.';
  if (tile.terrain === 'ruin') return 'Relics and stories. Strong legacy gains with political risk.';
  if (tile.terrain === 'ridge') return 'Hard to cross; unreliable for logistics.';
  if (tile.terrain === 'water') return 'Uncrossable without infrastructure.';
  return 'Safe travel corridor with low attrition.';
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  for (const tile of world.tiles.flat()) drawTile(tile);
  drawFactionLinks();
  drawVillages();
  drawCommanders();
  drawVignette();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#111d31');
  gradient.addColorStop(0.45, '#1b1630');
  gradient.addColorStop(1, '#0a2320');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (asset.diorama.complete) {
    ctx.globalAlpha = 0.22;
    ctx.drawImage(asset.diorama, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 85; i += 1) {
    const x = (i * 223 + pulse * (5 + (i % 4))) % canvas.width;
    const y = (i * 139 + Math.sin(pulse * 0.8 + i) * 16) % canvas.height;
    ctx.fillStyle = i % 2 ? '#7ec7be55' : '#9d70dc55';
    const size = i % 6 === 0 ? 3.2 : 1.6;
    ctx.fillRect(x, y, size, size);
  }
  ctx.strokeStyle = '#7aa3a833';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const ridgeY = canvas.height * (0.25 + i * 0.08) + Math.sin(pulse * 0.4 + i * 1.3) * 8;
    ctx.beginPath();
    ctx.moveTo(0, ridgeY);
    for (let x = 0; x <= canvas.width; x += 60) {
      ctx.lineTo(x, ridgeY + Math.sin(x * 0.01 + i) * (9 + i * 2));
    }
    ctx.stroke();
  }
}

function drawTile(tile: Tile) {
  const point = tilePoint(tile.x, tile.y);
  
  // Calculate depth based on tile position
  const depth = calculateTileDepth(tile.x, tile.y, ROWS, COLS);
  
  if (!tile.seen) {
    // Unseen tiles: flat diamond without depth
    drawDiamond(point.x, point.y, '#060c14', '#16212a');
    return;
  }
  
  const colors: Record<Terrain, string> = {
    meadow: '#234337',
    forest: '#173a2d',
    field: '#50492f',
    ruin: '#403647',
    ridge: '#2b3940',
    water: '#1b4252'
  };
  
  const near = Math.hypot(tile.x - state.position.x, tile.y - state.position.y) < 2.5;
  const baseColor = colors[tile.terrain];
  const highlightColor = near ? '#a4cab888' : '#72897f44';
  
  // Draw 2.75D tile with depth awareness
  const hx = TILE_W + 2;
  const hy = TILE_H + 4;
  renderTile2_75D(ctx, point.x - hx, point.y - hy, hx * 2, hy * 2, baseColor, depth, true);
  
  // Add highlight color with atmospheric perspective
  ctx.globalAlpha = Math.max(0.1, 1 - depth * 0.3);
  ctx.fillStyle = highlightColor;
  ctx.beginPath();
  ctx.moveTo(point.x, point.y - hy);
  ctx.lineTo(point.x + hx, point.y);
  ctx.lineTo(point.x, point.y + hy);
  ctx.lineTo(point.x - hx, point.y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  
  // Add subtle shadow based on depth
  renderShadow2_75D(ctx, point.x - hx, point.y, hx * 2, hy, depth);
  
  // Apply atmospheric perspective
  applyDepthShading(ctx, point.x - hx, point.y - hy, hx * 2, hy * 2, depth);
  
  // Draw details with depth-aware rendering
  if (tile.terrain === 'forest') drawTree(point.x, point.y, tile.tone);
  if (tile.terrain === 'field') drawField(point.x, point.y);
  if (tile.terrain === 'ruin') drawRuin(point.x, point.y);
  if (tile.terrain === 'ridge') drawRidge(point.x, point.y);
  if (tile.terrain === 'water') drawWater(point.x, point.y);
}

function drawDiamond(x: number, y: number, fill: string, stroke: string) {
  const hx = TILE_W + 2;
  const hy = TILE_H + 4;
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - hy);
  ctx.lineTo(x + hx, y);
  ctx.lineTo(x, y + hy);
  ctx.lineTo(x - hx, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTree(x: number, y: number, tone: number) {
  ctx.fillStyle = '#09120d';
  ctx.fillRect(x - 2, y - 7, 4, 16);
  ctx.fillStyle = tone % 2 ? '#336b4f' : '#2a573f';
  ctx.beginPath();
  ctx.arc(x, y - 12, 11, 0, Math.PI * 2);
  ctx.fill();
}

function drawField(x: number, y: number) {
  ctx.strokeStyle = '#ccb56e66';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 8 - 12, y + 11);
    ctx.lineTo(x + i * 8 + 12, y - 11);
    ctx.stroke();
  }
}

function drawRuin(x: number, y: number) {
  ctx.strokeStyle = '#c79eec99';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 16, y - 18, 32, 24);
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 18);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x + 22, y - 18);
  ctx.stroke();
}

function drawRidge(x: number, y: number) {
  ctx.fillStyle = '#516067';
  ctx.beginPath();
  ctx.moveTo(x - 30, y + 14);
  ctx.lineTo(x, y - 34);
  ctx.lineTo(x + 30, y + 14);
  ctx.closePath();
  ctx.fill();
}

function drawWater(x: number, y: number) {
  ctx.strokeStyle = '#5ab7ca88';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i += 1) {
    const wave = Math.sin(pulse * 4 + i + x * 0.01) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 6 + i * 6 + wave * 0.2);
    ctx.lineTo(x + 20, y - 6 + i * 6 - wave * 0.2);
    ctx.stroke();
  }
}

function drawFactionLinks() {
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 10]);
  state.villages.forEach((village, index) => {
    const next = state.villages[(index + 1) % state.villages.length];
    const a = tilePoint(village.x, village.y);
    const b = tilePoint(next.x, next.y);
    const faction = state.factions.find((entry) => entry.id === village.factionId);
    ctx.strokeStyle = `${faction?.color ?? '#c0b078'}66`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  });
  ctx.setLineDash([]);
}

function drawVillages() {
  state.villages.forEach((village) => {
    if (!world.tiles[village.y][village.x].seen) return;
    if (Math.hypot(village.x - state.position.x, village.y - state.position.y) > 18) return;
    const point = tilePoint(village.x, village.y);
    const faction = state.factions.find((entry) => entry.id === village.factionId);
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      drawHouse(point.x + Math.cos(angle) * 34, point.y + Math.sin(angle) * 16, faction?.color ?? '#d1b07a');
    }
    ctx.textAlign = 'center';
    ctx.font = '700 18px Georgia';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#05070a';
    ctx.strokeText(village.name, point.x, point.y + 55);
    ctx.fillStyle = '#f0dfab';
    ctx.fillText(village.name, point.x, point.y + 55);
  });
}

function drawHouse(x: number, y: number, color: string) {
  ctx.fillStyle = '#9b8261';
  ctx.strokeStyle = '#080a0d';
  ctx.lineWidth = 3;
  ctx.fillRect(x - 8, y - 8, 16, 14);
  ctx.strokeRect(x - 8, y - 8, 16, 14);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 8);
  ctx.lineTo(x, y - 20);
  ctx.lineTo(x + 11, y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawCommanders() {
  state.commanders.forEach((commander) => {
    const cx = commander.controller ? state.position.x : commander.location.x;
    const cy = commander.controller ? state.position.y : commander.location.y;
    const tile = world.tiles[Math.round(cy)]?.[Math.round(cx)];
    if (!tile?.seen) return;
    const point = tilePoint(cx, cy);
    const main = commander.id === state.controllerId;
    const color = classPalette[commander.class];
    ctx.save();
    ctx.translate(point.x, point.y - (main ? 38 : 28));
    ctx.rotate(pulse * (main ? 0.12 : 0.08));
    ctx.shadowBlur = main ? 18 : 8;
    ctx.shadowColor = color;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#06090f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, main ? -31 : -22);
    ctx.lineTo(main ? -28 : -19, main ? 22 : 14);
    ctx.lineTo(main ? 28 : 19, main ? 22 : 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

function drawVignette() {
  const vignette = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 280, canvas.width / 2, canvas.height / 2, 980);
  vignette.addColorStop(0, 'transparent');
  vignette.addColorStop(1, '#02050bc0');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function revealAround(x: number, y: number) {
  for (let yy = y - 3; yy <= y + 3; yy += 1) {
    for (let xx = x - 3; xx <= x + 3; xx += 1) {
      if (world.tiles[yy]?.[xx]) world.tiles[yy][xx].seen = true;
    }
  }
}

function findPath(sx: number, sy: number, tx: number, ty: number) {
  const queue: Array<{ x: number; y: number }> = [{ x: sx, y: sy }];
  const from = new Map<string, string | null>([[`${sx},${sy}`, null]]);
  while (queue.length) {
    const current = queue.shift()!;
    if (current.x === tx && current.y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = { x: current.x + dx, y: current.y + dy };
      const key = `${next.x},${next.y}`;
      const tile = world.tiles[next.y]?.[next.x];
      if (!tile || !tile.seen || !passable(tile) || from.has(key)) continue;
      from.set(key, `${current.x},${current.y}`);
      queue.push(next);
    }
  }
  const target = `${tx},${ty}`;
  if (!from.has(target)) return [];
  const result: Array<{ x: number; y: number }> = [];
  let key: string | null = target;
  while (key && key !== `${sx},${sy}`) {
    const [x, y] = key.split(',').map(Number);
    result.unshift({ x, y });
    key = from.get(key) ?? null;
  }
  return result;
}

function passable(tile: Tile) {
  return tile.terrain !== 'ridge' && tile.terrain !== 'water';
}

function tilePoint(x: number, y: number) {
  const camX = canvas.width * 0.5 - (state.position.x - state.position.y) * TILE_W;
  const camY = canvas.height * 0.34 - (state.position.x + state.position.y) * TILE_H;
  return { x: camX + (x - y) * TILE_W, y: camY + (x + y) * TILE_H };
}

function villageAt(x: number, y: number) {
  return state.villages.find((village) => village.x === x && village.y === y) ?? null;
}

function recruitableAt(x: number, y: number) {
  return state.commanders.find((commander) => !isControlled(commander.id) && commander.location.x === x && commander.location.y === y) ?? null;
}

function factionName(factionId: string) {
  return state.factions.find((faction) => faction.id === factionId)?.name ?? 'Unknown';
}

function controlled() {
  return state.commanders.filter((commander) => isControlled(commander.id));
}

function isControlled(commanderId: string) {
  const commander = state.commanders.find((entry) => entry.id === commanderId);
  return !!commander && (commander.controller || commander.inCascade);
}

function currentCohortCap() {
  return clamp(state.cohortCap, 1, MAX_COMMANDERS);
}

function progressionCap() {
  const legacyTier = Math.floor(state.legacy / 14);
  const reputationTier = Math.floor(state.reputation / 25);
  const discoveryTier = Math.floor(state.discovered.length / 16);
  const heirTier = Math.floor((state.heir - 1) / 2);
  return clamp(1 + legacyTier + reputationTier + discoveryTier + heirTier, 1, MAX_COMMANDERS);
}

function maybeExpandCohortCap() {
  const next = progressionCap();
  if (next > state.cohortCap) {
    state.cohortCap = next;
    if (state.capNotified < next) {
      state.capNotified = next;
      addLog(`Your clout grew. Cohort cap is now ${next}.`);
    }
  }
}

function getController() {
  const controller = state.commanders.find((commander) => commander.id === state.controllerId);
  if (!controller) throw new Error('Missing controller commander');
  return controller;
}

function adjustFaction(factionId: string, delta: number) {
  const faction = state.factions.find((entry) => entry.id === factionId);
  if (!faction) return;
  faction.relation = clamp(faction.relation + delta, -100, 100);
}

function cycleGear(item: GearItem): GearItem {
  const items: GearItem[] = ['None', 'Bronze', 'Iron', 'Silk', 'Relic'];
  return items[(items.indexOf(item) + 1) % items.length];
}

function addLog(line: string) {
  state.log.unshift(`Y${state.year} · ${line}`);
  state.log = state.log.slice(0, 12);
}

function createWorld(seed: number, villages: Village[], factions: Faction[]) {
  const prng = new PRNG(seed);
  const tiles: Tile[][] = [];
  for (let y = 0; y < ROWS; y += 1) {
    const row: Tile[] = [];
    for (let x = 0; x < COLS; x += 1) {
      const tone = prng.nextInt(0, 100);
      let terrain: Terrain = tone < 26 ? 'forest' : tone < 43 ? 'field' : tone < 50 ? 'ruin' : tone > 92 ? 'ridge' : tone > 86 ? 'water' : 'meadow';
      if (x === 0 || y === ROWS - 1) terrain = 'meadow';
      row.push({ x, y, terrain, seen: false, tone });
    }
    tiles.push(row);
  }
  villages.forEach((village) => {
    tiles[village.y][village.x].terrain = 'meadow';
  });
  factions.forEach((faction) => {
    const factionVillages = villages.filter((village) => village.factionId === faction.id);
    faction.influence = clamp(35 + factionVillages.length * 12 + Math.floor(faction.relation / 5), 0, 100);
  });
  return { tiles };
}

function checkFeatureUnlocks() {
  // Politics: Unlock after age 10 (understand cascade + faction interactions)
  if (!state.unlockedFeatures.politics && state.age >= 10) {
    state.unlockedFeatures.politics = true;
    state.log.push(`Y${state.year} · Politics unlocked! Manage faction relations and influence from the Politics tab.`);
  }
  
  // Legacy Pool (previous life items): Unlock after first heir turn
  if (!state.unlockedFeatures.legacy_pool && state.heir >= 2) {
    state.unlockedFeatures.legacy_pool = true;
    state.log.push(`Y${state.year} · You can now inherit relics and equipment from previous lives!`);
  }
  
  // Arcana/spellcasting: Unlock when first combat is encountered
  if (!state.unlockedFeatures.arcana && state.year > 2) {
    state.unlockedFeatures.arcana = true;
    state.log.push(`Y${state.year} · Combat spellcasting available. Swipe geometric shapes on the battle pad.`);
  }
}

function showOnboarding() {
  const modal = q<HTMLElement>('#modal');
  const title = q<HTMLElement>('#modalTitle');
  const copy = q<HTMLElement>('#modalCopy');
  const choices = q<HTMLElement>('#modalChoices');
  
  title.textContent = 'Welcome, Commander';
  copy.innerHTML = `
    <p>You begin alone in a procedural world, with one life to build a legacy.</p>
    <p><strong>Goal:</strong> Build your approval and reputation. When you die, your heir continues your work in the same world.</p>
    <p><strong>How to Play:</strong></p>
    <ul style="margin: 8px 0; padding-left: 16px;">
      <li>Click tiles to move across the overland map</li>
      <li>Tap the bottom menu icons to view your life, commanders, politics, and log</li>
      <li>Visit villages to negotiate resources and recruit roaming commanders</li>
      <li>Use "Run season" to resolve all commander orders</li>
      <li>When age reaches 70, start your heir's journey</li>
    </ul>
    <p><em>You will die. That's not failure—that's how legends are built.</em></p>
  `;
  
  choices.innerHTML = '<button class="primary" id="startGame" style="width: 100%; padding: 12px;">Start Your Journey</button>';
  q<HTMLButtonElement>('#startGame').onclick = () => {
    modal.hidden = true;
    eventOpen = false;
  };
  
  modal.hidden = false;
  eventOpen = true;
}

function freshState(): SaveData {
  const seed = Math.floor(10000 + Math.random() * 89999);
  const prng = new PRNG(seed);
  const factions: Faction[] = [
    { id: 'river-league', name: 'River League', relation: 8, influence: 46, color: '#78c7ff' },
    { id: 'amber-throne', name: 'Amber Throne', relation: -5, influence: 50, color: '#f3b16f' },
    { id: 'veil-commons', name: 'Veil Commons', relation: 14, influence: 42, color: '#8ad9ad' }
  ];
  const villages = generateVillages(prng, factions);
  const home = villages[0];
  const commanders: Commander[] = [
    spawnCommander(prng, {
      id: 'controller',
      name: 'Controller',
      class: 'Tactician',
      personality: 'steady',
      controller: true,
      inCascade: true,
      factionId: null,
      x: home.x,
      y: home.y
    })
  ];
  const presets: Array<{ name: string; class: CommanderClass; personality: Personality; factionId: string | null; inCascade?: boolean }> = [
    { name: 'Marshal Aya', class: 'Vanguard', personality: 'reckless', factionId: 'amber-throne' },
    { name: 'Scribe Tern', class: 'Broker', personality: 'careful', factionId: 'river-league' },
    { name: 'Warden Cinder', class: 'Warden', personality: 'steady', factionId: 'veil-commons' },
    { name: 'Lark Fen', class: 'Ranger', personality: 'empathetic', factionId: null, inCascade: false },
    { name: 'Edda Moor', class: 'Arcanist', personality: 'proud', factionId: null, inCascade: false },
    { name: 'Galen Pike', class: 'Tactician', personality: 'cold', factionId: 'amber-throne' },
    { name: 'Iris North', class: 'Broker', personality: 'careful', factionId: 'river-league' },
    { name: 'Vale Drum', class: 'Vanguard', personality: 'reckless', factionId: null }
  ];
  presets.forEach((preset, index) => {
    const village = villages[(index + 1) % villages.length];
    commanders.push(spawnCommander(prng, {
      id: `preset-${index}`,
      name: preset.name,
      class: preset.class,
      personality: preset.personality,
      controller: false,
      inCascade: !!preset.inCascade,
      factionId: preset.factionId,
      x: village.x,
      y: village.y
    }));
  });
  // Start with only 3-5 roaming commanders on first playthrough (simplified)
  while (commanders.length < 5) {
    const x = prng.nextInt(1, COLS - 2);
    const y = prng.nextInt(1, ROWS - 2);
    commanders.push(spawnCommander(prng, {
      id: `rng-${commanders.length}`,
      name: proceduralName(prng),
      class: randomClass(prng),
      personality: randomPersonality(prng),
      controller: false,
      inCascade: false,
      factionId: prng.next() < 0.6 ? factions[prng.nextInt(0, factions.length - 1)].id : null,
      x,
      y
    }));
  }
  const children: HeirChild[] = [spawnChild(prng, 1), spawnChild(prng, 2), spawnChild(prng, 3)];
  return {
    seed,
    year: 1,
    age: 18,
    heir: 1,
    legacy: 0,
    reputation: 20,
    grain: 15,
    timber: 10,
    relics: 0,
    cohortCap: 1,
    controllerId: 'controller',
    designatedHeirId: null,
    designatedHeirType: null,
    capNotified: 1,
    location: { x: home.x, y: home.y },
    position: { x: home.x, y: home.y },
    factions,
    villages,
    commanders,
    children,
    discovered: [],
    alive: true,
    log: ['Y1 · You begin alone. Build clout to unlock retainer slots.'],
    selectedCommanderId: 'controller',
    firstTime: true,
    unlockedFeatures: { politics: false, arcana: false, legacy_pool: false }
  };
}

function generateVillages(prng: PRNG, factions: Faction[]) {
  const names = ['Briarwake', 'Orchard Fold', 'Grey Reed', 'Millhollow', 'Tallow End', 'Saint Vey', 'Cinder Vale', 'Foxmere', 'Copper Fen'];
  const villages: Village[] = [];
  names.forEach((name, index) => {
    let attempts = 0;
    let x = 0;
    let y = 0;
    do {
      x = prng.nextInt(4, COLS - 5);
      y = prng.nextInt(4, ROWS - 5);
      attempts += 1;
    } while (attempts < 80 && villages.some((village) => Math.hypot(village.x - x, village.y - y) < 8));
    const faction = factions[index % factions.length];
    villages.push(spawnVillage(`village-${index}`, name, x, y, faction.id, prng));
  });
  return villages;
}

function spawnVillage(id: string, name: string, x: number, y: number, factionId: string, prng: PRNG): Village {
  return {
    id,
    name,
    x,
    y,
    factionId,
    population: prng.nextInt(18, 44),
    economy: { grain: prng.nextInt(30, 80), timber: prng.nextInt(30, 80), arcana: prng.nextInt(20, 70) }
  };
}

function spawnCommander(
  prng: PRNG,
  init: {
    id: string;
    name: string;
    class: CommanderClass;
    personality: Personality;
    controller: boolean;
    inCascade: boolean;
    factionId: string | null;
    x: number;
    y: number;
  }
): Commander {
  const abilityPool: Ability[] = ['Brace', 'Ambush', 'Volley', 'Ward', 'Bargain', 'Rally'];
  const perkPool: Perk[] = ['IronDiscipline', 'Quartermaster', 'Diplomat', 'Populist', 'Firebrand', 'Caretaker'];
  const traitPool = ['loyal', 'ambitious', 'patient', 'skeptical', 'pious', 'pragmatic', 'idealistic', 'mercenary'];
  const randomTraits = [traitPool[prng.nextInt(0, traitPool.length - 1)], traitPool[prng.nextInt(0, traitPool.length - 1)]];
  const randomAbilities = [abilityPool[prng.nextInt(0, abilityPool.length - 1)], abilityPool[prng.nextInt(0, abilityPool.length - 1)]];
  const randomPerks = [perkPool[prng.nextInt(0, perkPool.length - 1)]];
  return {
    id: init.id,
    name: init.name,
    class: init.class,
    personality: init.personality,
    traits: Array.from(new Set(randomTraits)),
    abilities: Array.from(new Set(randomAbilities)),
    perks: Array.from(new Set(randomPerks)),
    stats: {
      command: prng.nextInt(35, 85),
      tactic: prng.nextInt(35, 85),
      diplomacy: prng.nextInt(30, 85),
      grit: prng.nextInt(35, 90),
      cunning: prng.nextInt(30, 85)
    },
    malleability: {
      gear: prng.nextInt(30, 90),
      abilities: prng.nextInt(30, 90),
      traits: prng.nextInt(20, 80)
    },
    approval: init.controller ? 100 : prng.nextInt(35, 75),
    morale: init.controller ? 100 : prng.nextInt(35, 75),
    preferredOrder: randomOrder(prng),
    currentOrder: 'hold',
    pawns: init.controller ? 34 : prng.nextInt(12, 80),
    factionId: init.factionId,
    location: { x: init.x, y: init.y },
    recruitDifficulty: prng.nextInt(20, 85),
    equipment: {
      weapon: 'Bronze',
      armor: 'Bronze',
      trinket: prng.next() < 0.4 ? 'Silk' : 'None'
    },
    controller: init.controller,
    inCascade: init.inCascade || init.controller,
    age: init.controller ? 18 : prng.nextInt(21, 58)
  };
}

function spawnChild(prng: PRNG, lineage: number): HeirChild {
  return {
    id: `child-${lineage}-${prng.nextInt(100, 999)}`,
    name: proceduralName(prng),
    age: prng.nextInt(10, 17),
    personality: randomPersonality(prng),
    potential: {
      command: prng.nextInt(30, 90),
      tactic: prng.nextInt(30, 90),
      diplomacy: prng.nextInt(30, 90),
      grit: prng.nextInt(30, 90),
      cunning: prng.nextInt(30, 90)
    }
  };
}

function randomClass(prng: PRNG): CommanderClass {
  const items: CommanderClass[] = ['Vanguard', 'Tactician', 'Warden', 'Arcanist', 'Broker', 'Ranger'];
  return items[prng.nextInt(0, items.length - 1)];
}

function randomPersonality(prng: PRNG): Personality {
  const items: Personality[] = ['steady', 'reckless', 'careful', 'proud', 'empathetic', 'cold'];
  return items[prng.nextInt(0, items.length - 1)];
}

function randomOrder(prng: PRNG): OrderType {
  const items: OrderType[] = ['hold', 'patrol', 'raid', 'trade', 'inspire'];
  return items[prng.nextInt(0, items.length - 1)];
}

function proceduralName(prng: PRNG) {
  const first = ['Ari', 'Bel', 'Caro', 'Dane', 'Eda', 'Fen', 'Gale', 'Hale', 'Ira', 'Joss', 'Kira', 'Lorn'];
  const last = ['Moor', 'Pike', 'Dawn', 'Rell', 'Voss', 'Tern', 'Vale', 'Storm', 'Ives', 'Rook', 'Fenn', 'Crow'];
  return `${first[prng.nextInt(0, first.length - 1)]} ${last[prng.nextInt(0, last.length - 1)]}`;
}

function loadState(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshState();
    const parsed = JSON.parse(raw) as Partial<SaveData> & { commanders?: Array<Partial<Commander>> };
    const merged = { ...freshState(), ...parsed } as SaveData;
    // Keep newly generated entities if schema changes
    if (!Array.isArray(parsed.commanders) || parsed.commanders.length === 0) return freshState();
    merged.commanders = merged.commanders.map((commander) => ({
      ...commander,
      inCascade: typeof commander.inCascade === 'boolean' ? commander.inCascade : commander.controller || commander.factionId === null,
      age: typeof commander.age === 'number' ? commander.age : commander.controller ? merged.age : 32
    }));
    if (!Array.isArray(merged.children)) merged.children = [];
    if (!merged.position || typeof merged.position.x !== 'number' || typeof merged.position.y !== 'number') {
      merged.position = { x: merged.location.x, y: merged.location.y };
    }
    const inCascadeCount = merged.commanders.filter((commander) => commander.controller || commander.inCascade).length;
    merged.cohortCap = clamp(typeof merged.cohortCap === 'number' ? merged.cohortCap : 1, 1, MAX_COMMANDERS);
    if (inCascadeCount > merged.cohortCap) merged.cohortCap = Math.min(MAX_COMMANDERS, inCascadeCount);
    merged.capNotified = typeof merged.capNotified === 'number' ? merged.capNotified : merged.cohortCap;
    if (typeof merged.designatedHeirId !== 'string') merged.designatedHeirId = null;
    if (merged.designatedHeirType !== 'retainer' && merged.designatedHeirType !== 'child') merged.designatedHeirType = null;
    return merged;
  } catch {
    localStorage.removeItem(SAVE_KEY);
    return freshState();
  }
}

function save() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}
