import './style.css';
import { ChiptuneSynth } from './audio/synth';
import { PRNG } from './sim/prng';

type Terrain = 'meadow' | 'forest' | 'field' | 'ruin' | 'peak' | 'water' | 'village';
type Tile = { col: number; row: number; terrain: Terrain; variation: number; revealed: boolean };
type GameState = {
  seed: number;
  col: number;
  row: number;
  age: number;
  heir: number;
  stamina: number;
  maxStamina: number;
  provisions: number;
  timber: number;
  relics: number;
  reputation: number;
  legacy: number;
  moves: number;
  bonds: number;
  visited: string[];
  discovered: string[];
  villageBonds: Record<string, number>;
  alive: boolean;
};
type Village = { name: string; need: 'provisions' | 'timber'; col: number; row: number; color: string };
type EventChoice = { label: string; detail: string; apply: () => void };

const ROWS = 9;
const COLS = 12;
const SAVE_KEY = 'overland-legacy-save-v1';
const synth = new ChiptuneSynth();
const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing app root');

const shell = document.createElement('main');
shell.className = 'game-shell';
const canvas = document.createElement('canvas');
canvas.width = 1600;
canvas.height = 960;
canvas.className = 'world-canvas';
const ctx = canvas.getContext('2d') ?? (() => {
  throw new Error('2D canvas unavailable');
})();
const ui = document.createElement('section');
ui.className = 'ui-layer';
ui.innerHTML = `
  <header class="topbar">
    <div class="identity">
      <span>ENDLESS OVERLAND ROGUELITE</span>
      <h1>Ember Atlas</h1>
    </div>
    <div class="seed">WORLD <strong class="seed-value"></strong></div>
    <div class="top-actions">
      <button class="sound" type="button">Sound</button>
      <button class="fullscreen" type="button">Fullscreen</button>
      <button class="reset" type="button">New world</button>
    </div>
  </header>
  <aside class="stats">
    <div class="portrait tetra"></div>
    <div class="life">
      <span>HEIR <b class="heir">1</b></span>
      <strong><b class="age">18</b> / 70 YEARS</strong>
      <i class="life-track"><span></span></i>
    </div>
    <div class="stat-grid">
      <div><span>Stamina</span><b class="stamina">8 / 8</b></div>
      <div><span>Provisions</span><b class="provisions">7</b></div>
      <div><span>Timber</span><b class="timber">3</b></div>
      <div><span>Relics</span><b class="relics">0</b></div>
      <div><span>Reputation</span><b class="reputation">10</b></div>
      <div><span>Legacy</span><b class="legacy">0</b></div>
    </div>
  </aside>
  <aside class="quest-panel">
    <span class="kicker">THE LONG MEMORY</span>
    <h2>Build a legacy.</h2>
    <p>Make this seed remember you. Every journey carries your legacy forward.</p>
    <div class="goals">
      <div><span>Earn 100 legacy</span><b class="legacy-goal">0 / 100</b><i><em class="legacy-progress"></em></i></div>
      <div><span>Bind 5 villages</span><b class="bond-goal">0 / 5</b><i><em class="bond-progress"></em></i></div>
      <div><span>Recover 4 relics</span><b class="relic-goal">0 / 4</b><i><em class="relic-progress"></em></i></div>
    </div>
    <div class="hint">CLICK A TILE TO TRAVEL<br>WASD / ARROWS TO STEP</div>
  </aside>
  <section class="context-card">
    <span class="tile-label">Briarwake</span>
    <strong class="tile-title">A patient village</strong>
    <p class="tile-copy">Click a nearby tile to begin.</p>
  </section>
  <section class="chronicle">
    <span>CHRONICLE</span>
    <div class="log"></div>
  </section>
  <footer class="game-controls">
    <button class="camp primary" type="button">Make camp</button>
    <button class="interact" type="button">Inspect</button>
    <span class="control-help">Move: click / WASD · Camp: C · Interact: E</span>
  </footer>
  <section class="event-modal" hidden>
    <article>
      <span class="event-kicker">A MOMENT IN THE REALM</span>
      <h2></h2>
      <p></p>
      <div class="event-choices"></div>
    </article>
  </section>
  <section class="victory" hidden>
    <article>
      <span>YOUR SEED REMEMBERS</span>
      <h2>Legacy made.</h2>
      <p>The realm now carries this life forward. Keep exploring, or begin an heir in the same evolving world.</p>
      <button class="continue">Keep exploring</button>
      <button class="new-heir">Begin an heir</button>
    </article>
  </section>
`;
shell.append(canvas, ui);
app.replaceChildren(shell);

const q = <T extends HTMLElement>(selector: string) => ui.querySelector<T>(selector)!;
const eventModal = q<HTMLElement>('.event-modal');
const victoryModal = q<HTMLElement>('.victory');
let state = loadState();
let world = createWorld(state.seed);
let path: { col: number; row: number }[] = [];
let moveTimer = 0;
let cameraPulse = 0;
let soundOn = false;
let eventOpen = false;
let completed = false;
let previous = performance.now();

q('.seed-value').textContent = String(state.seed);
q<HTMLButtonElement>('.sound').onclick = () => {
  soundOn = !soundOn;
  q('.sound').textContent = soundOn ? 'Sound on' : 'Sound off';
  if (soundOn) synth.start();
  else synth.stop();
};
q<HTMLButtonElement>('.fullscreen').onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void shell.requestFullscreen();
};
q<HTMLButtonElement>('.reset').onclick = () => {
  if (!window.confirm('Begin a new unique world? Your current legacy will be replaced.')) return;
  localStorage.removeItem(SAVE_KEY);
  state = freshState();
  world = createWorld(state.seed);
  path = [];
  completed = false;
  addLog('A new seed wakes beneath the stars.');
  save();
  updateUi();
};
q<HTMLButtonElement>('.camp').onclick = rest;
q<HTMLButtonElement>('.interact').onclick = interactAtHero;
q<HTMLButtonElement>('.continue').onclick = () => {
  victoryModal.hidden = true;
  completed = true;
};
q<HTMLButtonElement>('.new-heir').onclick = startHeir;

canvas.addEventListener('pointermove', (event) => {
  const tile = tileFromPointer(event);
  updateContext(tile);
  canvas.style.cursor = tile && isPassable(tile) ? 'crosshair' : 'default';
});
canvas.addEventListener('pointerdown', (event) => {
  if (eventOpen || !state.alive) return;
  const tile = tileFromPointer(event);
  if (!tile || !isPassable(tile)) return;
  path = findPath(state.col, state.row, tile.col, tile.row);
  if (path.length === 0) nudge('No path from here.');
});
window.addEventListener('keydown', (event) => {
  if (eventOpen && event.key === 'Escape') return;
  const key = event.key.toLowerCase();
  const offsets: Record<string, [number, number]> = {
    w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1],
    a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0]
  };
  if (offsets[key]) {
    event.preventDefault();
    const [dc, dr] = offsets[key];
    moveTo(state.col + dc, state.row + dr);
  } else if (key === 'c') rest();
  else if (key === 'e') interactAtHero();
});
window.addEventListener('beforeunload', save);

requestAnimationFrame(frame);
addLog(`Heir ${state.heir} enters the same remembered realm at age ${state.age}.`);
updateUi();

function frame(now: number) {
  const dt = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  cameraPulse += dt;
  moveTimer += dt;
  if (path.length > 0 && moveTimer >= 0.22 && !eventOpen && state.alive && state.stamina > 0) {
    moveTimer = 0;
    const next = path.shift()!;
    enterTile(next.col, next.row);
  }
  draw(cameraPulse);
  requestAnimationFrame(frame);
}

function moveTo(col: number, row: number) {
  if (eventOpen || !state.alive) return;
  const tile = tileAt(col, row);
  if (!tile || !isPassable(tile)) return nudge('That edge of the realm cannot be crossed.');
  path = findPath(state.col, state.row, col, row);
}

function enterTile(col: number, row: number) {
  if (state.stamina <= 0) {
    path = [];
    nudge('No stamina. Make camp to age a year and recover.');
    return;
  }
  const tile = tileAt(col, row);
  if (!tile || !isPassable(tile)) return;
  state.col = col;
  state.row = row;
  state.stamina -= 1;
  state.moves += 1;
  const key = tileKey(tile);
  const wasDiscovered = state.discovered.includes(key);
  revealAround(col, row);
  if (!wasDiscovered) {
    state.discovered.push(key);
    gainLegacy(2);
  }
  if (!wasDiscovered) resolveTile(tile);
  interactAtHero();
  cameraPulse = 0;
  save();
  updateUi();
  if (state.stamina === 0) nudge('Camp is your only way forward. Press C.');
}

function resolveTile(tile: Tile) {
  switch (tile.terrain) {
    case 'forest':
      state.timber += 2;
      addLog('Cut fallen timber without taking a living tree.');
      break;
    case 'field':
      state.provisions += 2;
      addLog('Gleaned two provisions from an open field.');
      break;
    case 'ruin':
      state.relics += 1;
      gainLegacy(8);
      addLog('Recovered a relic from beneath the ivy.');
      synth.dieRoll();
      break;
    case 'meadow':
      if (tile.variation % 7 === 0) randomEvent();
      break;
  }
}

function interactAtHero() {
  if (eventOpen || !state.alive) return;
  const tile = tileAt(state.col, state.row);
  if (!tile) return;
  const village = villageAt(tile.col, tile.row);
  if (village) return openVillage(village);
  if (tile.terrain === 'ruin') {
    openEvent('The sleeping archive', 'A geometric chamber opens under your hand. Its old voices offer a bargain.', [
      { label: 'Study the marks', detail: '+6 legacy, -1 provision', apply: () => {
        if (state.provisions < 1) return nudge('You need one provision to stay here.');
        state.provisions -= 1;
        gainLegacy(6);
      } },
      { label: 'Leave it untouched', detail: '+2 reputation', apply: () => { state.reputation += 2; } }
    ]);
  } else {
    nudge(tileHint(tile).detail);
  }
}

function openVillage(village: Village) {
  const trust = state.villageBonds[village.name] ?? 0;
  if (trust === 0) {
    openEvent(village.name, `${village.name} keeps its own weather, griefs, and little victories. ${capitalize(village.need)} has been scarce this season.`, [
      { label: `Share ${village.need}`, detail: `-2 ${village.need}, +1 bond, +12 legacy`, apply: () => {
        const amount = state[village.need];
        if (amount < 2) return nudge(`Bring 2 ${village.need} to form this bond.`);
        state[village.need] -= 2;
        bondVillage(village);
      } },
      { label: 'Offer your labor', detail: '-2 stamina, +1 bond, +8 legacy', apply: () => {
        if (state.stamina < 2) return nudge('You are too tired to work. Make camp first.');
        state.stamina -= 2;
        state.villageBonds[village.name] = 1;
        state.bonds += 1;
        gainLegacy(8);
        addLog(`${village.name} now counts you as a friend.`);
      } },
      { label: 'Listen, then leave', detail: '+2 reputation, no cost', apply: () => {
        state.reputation += 2;
        addLog(`You learned the names of three families in ${village.name}.`);
      } }
    ]);
  } else {
    openEvent(`${village.name} remembers`, 'People greet you by name. The village can trade, host, or send you toward something old.', [
      { label: 'Trade materials', detail: '-2 timber, +3 provisions, +4 legacy', apply: () => {
        if (state.timber < 2) return nudge('Bring 2 timber to trade.');
        state.timber -= 2;
        state.provisions += 3;
        gainLegacy(4);
      } },
      { label: 'Tell a long story', detail: '-1 provision, +2 reputation, +6 legacy', apply: () => {
        if (state.provisions < 1) return nudge('A story is better with supper.');
        state.provisions -= 1;
        state.reputation += 2;
        gainLegacy(6);
      } },
      { label: 'Search together', detail: 'Reveal one hidden ruin and gain a relic', apply: () => {
        if (state.villageBonds[village.name] >= 2) return nudge('This village has already shared its hidden place.');
        const hidden = world.tiles.flat().find((candidate) => candidate.terrain === 'ruin' && !candidate.revealed);
        if (hidden) revealAround(hidden.col, hidden.row);
        state.villageBonds[village.name] = 2;
        state.relics += 1;
        gainLegacy(5);
        addLog(`${village.name} shared a piece of its hidden memory.`);
      } }
    ]);
  }
}

function bondVillage(village: Village) {
  state.villageBonds[village.name] = 1;
  state.bonds += 1;
  state.reputation += 5;
  gainLegacy(12);
  addLog(`${village.name} raised a new mark in your name.`);
}

function randomEvent() {
  const roll = (state.moves * 17 + state.seed) % 3;
  if (roll === 0) {
    openEvent('The forked road', 'Two travelers argue beside a fallen cart. One guards a family, one guards a cargo.', [
      { label: 'Help move the cart', detail: '-1 stamina, +4 reputation, +5 legacy', apply: () => { state.stamina = Math.max(0, state.stamina - 1); state.reputation += 4; gainLegacy(5); } },
      { label: 'Walk with the family', detail: '-1 provision, +8 legacy', apply: () => { state.provisions = Math.max(0, state.provisions - 1); gainLegacy(8); } }
    ]);
  } else if (roll === 1) {
    openEvent('A white stag', 'It waits where the path enters the old trees, watching whether you chase or listen.', [
      { label: 'Follow quietly', detail: '+1 relic, +1 bond progress, -2 stamina', apply: () => { state.relics += 1; state.stamina = Math.max(0, state.stamina - 2); gainLegacy(7); } },
      { label: 'Let it pass', detail: '+3 reputation', apply: () => { state.reputation += 3; } }
    ]);
  }
}

function rest() {
  if (eventOpen) return;
  if (state.provisions <= 0) {
    state.legacy = Math.max(0, state.legacy - 3);
    state.reputation = Math.max(0, state.reputation - 2);
    addLog('Hunger and exposure stripped a little from your name.');
  } else {
    state.provisions -= 1;
    addLog('You made camp, ate, and listened to the dark.');
  }
  state.stamina = state.maxStamina;
  state.age += 1;
  state.maxStamina = Math.max(4, 8 - Math.floor((state.age - 45) / 5));
  const illnessChance = Math.max(0, (state.age - 35) * 0.006);
  if (state.age >= 70 || new PRNG(state.seed + state.moves * 97 + state.heir).next() < illnessChance) {
    die();
    return;
  }
  path = [];
  save();
  updateUi();
}

function die() {
  state.alive = false;
  gainLegacy(Math.floor(state.reputation / 2));
  addLog(`Heir ${state.heir} died at ${state.age}. ${state.legacy} legacy remains.`);
  openEvent('A life ends. The seed remains.', 'Your heir is gone, but the villages, relics, reputation, and legacy carry into the same world.', [
    { label: 'Raise the next heir', detail: 'Keep legacy, bonds, and discoveries', apply: () => startHeir() }
  ]);
}

function startHeir() {
  state.heir += 1;
  state.age = 18;
  state.alive = true;
  state.stamina = state.maxStamina = 8;
  state.provisions = Math.max(5, Math.floor(state.provisions / 2));
  state.timber = Math.max(2, Math.floor(state.timber / 2));
  state.reputation = Math.max(5, Math.floor(state.reputation * 0.7));
  state.col = 1;
  state.row = 7;
  path = [];
  victoryModal.hidden = true;
  addLog(`Heir ${state.heir} begins in the remembered world.`);
  closeEvent();
  save();
  updateUi();
}

function openEvent(title: string, copy: string, choices: EventChoice[]) {
  eventOpen = true;
  path = [];
  eventModal.hidden = false;
  q<HTMLElement>('.event-modal h2').textContent = title;
  q<HTMLElement>('.event-modal p').textContent = copy;
  const holder = q<HTMLElement>('.event-choices');
  holder.replaceChildren();
  choices.forEach((choice) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<strong>${choice.label}</strong><span>${choice.detail}</span>`;
    button.onclick = () => {
      choice.apply();
      closeEvent();
      save();
      updateUi();
      checkVictory();
    };
    holder.append(button);
  });
}

function closeEvent() {
  eventOpen = false;
  eventModal.hidden = true;
}

function updateUi() {
  q('.seed-value').textContent = String(state.seed);
  q('.heir').textContent = String(state.heir);
  q('.age').textContent = String(state.age);
  q('.stamina').textContent = `${state.stamina} / ${state.maxStamina}`;
  q('.provisions').textContent = String(state.provisions);
  q('.timber').textContent = String(state.timber);
  q('.relics').textContent = String(state.relics);
  q('.reputation').textContent = String(state.reputation);
  q('.legacy').textContent = String(state.legacy);
  q('.legacy-goal').textContent = `${Math.min(100, state.legacy)} / 100`;
  q('.bond-goal').textContent = `${state.bonds} / 5`;
  q('.relic-goal').textContent = `${Math.min(4, state.relics)} / 4`;
  (q('.legacy-progress') as HTMLElement).style.width = `${Math.min(100, state.legacy)}%`;
  (q('.bond-progress') as HTMLElement).style.width = `${Math.min(100, state.bonds * 20)}%`;
  (q('.relic-progress') as HTMLElement).style.width = `${Math.min(100, state.relics * 25)}%`;
  (q('.life-track span') as HTMLElement).style.width = `${Math.min(100, ((state.age - 18) / 52) * 100)}%`;
  revealAround(state.col, state.row);
  const tile = tileAt(state.col, state.row);
  if (tile) updateContext(tile);
  renderLog();
  checkVictory();
}

function checkVictory() {
  if (!completed && state.legacy >= 100 && state.bonds >= 5 && state.relics >= 4) {
    victoryModal.hidden = false;
    completed = true;
  }
}

function gainLegacy(amount: number) {
  state.legacy += amount;
}

function updateContext(tile: Tile | null) {
  if (!tile || !tile.revealed) {
    q('.tile-label').textContent = 'BEYOND THE KNOWN';
    q('.tile-title').textContent = 'Unrevealed country';
    q('.tile-copy').textContent = 'Travel toward this edge to learn what the seed remembers.';
    return;
  }
  const hint = tileHint(tile);
  q('.tile-label').textContent = `${tile.col + 1}.${tile.row + 1} // ${hint.label}`;
  q('.tile-title').textContent = hint.title;
  q('.tile-copy').textContent = hint.detail;
}

function tileHint(tile: Tile) {
  const village = villageAt(tile.col, tile.row);
  if (village) return { label: 'VILLAGE', title: village.name, detail: `${state.villageBonds[village.name] ? 'A known bond' : `Needs ${village.need}`} · Press E or click Inspect.` };
  const hints: Record<Terrain, { label: string; title: string; detail: string }> = {
    meadow: { label: 'OPEN GROUND', title: 'Quiet meadow', detail: 'Safe ground, occasional travelers, and a clear view.' },
    forest: { label: 'FOREST', title: 'Old-growth wood', detail: 'First exploration yields 2 timber.' },
    field: { label: 'HARVEST', title: 'Abandoned fields', detail: 'First exploration yields 2 provisions.' },
    ruin: { label: 'RELIC SITE', title: 'Ivy-wrapped ruin', detail: 'First exploration yields a relic and 8 legacy.' },
    peak: { label: 'HIGH PASS', title: 'Stone teeth', detail: 'Impassable from this lowland route.' },
    water: { label: 'DEEP WATER', title: 'Black water', detail: 'No bridge reaches this far.' },
    village: { label: 'VILLAGE', title: 'Village', detail: 'People live here.' }
  };
  return hints[tile.terrain];
}

function draw(t: number) {
  ctx.fillStyle = '#071017';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawSky(t);
  drawTiles(t);
  drawRoutes();
  drawVillages(t);
  drawHero(t);
  drawVignette();
}

function drawSky(t: number) {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#091827');
  gradient.addColorStop(0.5, '#171026');
  gradient.addColorStop(1, '#071e1b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 55; i += 1) {
    const x = (i * 233 + t * (4 + i % 3)) % canvas.width;
    const y = (i * 91 + Math.sin(t * 0.2 + i) * 8) % 760;
    ctx.fillStyle = i % 2 ? '#9e68db55' : '#5cdbbd55';
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawTiles(t: number) {
  for (const tile of world.tiles.flat()) {
    const point = tilePoint(tile.col, tile.row);
    const dist = Math.hypot(tile.col - state.col, tile.row - state.row);
    if (!tile.revealed) {
      ctx.fillStyle = '#050a10';
      diamond(point.x, point.y, '#090f17', '#1b2830');
      continue;
    }
    const colors: Record<Terrain, string> = {
      meadow: '#244331', forest: '#173d2e', field: '#4b4829', ruin: '#3c3445',
      peak: '#26343c', water: '#173d4b', village: '#34402c'
    };
    diamond(point.x, point.y, colors[tile.terrain], dist < 2 ? '#6f887744' : '#50665f33');
    if (tile.terrain === 'water') {
      ctx.strokeStyle = '#4da6bd44';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(point.x - 22, point.y - 4);
      ctx.lineTo(point.x + 22, point.y - 4);
      ctx.stroke();
    } else if (tile.terrain === 'forest') {
      drawTree(point.x, point.y, tile.variation);
    } else if (tile.terrain === 'field') {
      drawField(point.x, point.y);
    } else if (tile.terrain === 'ruin') {
      drawRuin(point.x, point.y, Math.sin(t + tile.variation) * 0.1);
    } else if (tile.terrain === 'peak') {
      drawPeak(point.x, point.y);
    }
  }
  path.forEach((step, i) => {
    if (i > 8) return;
    const point = tilePoint(step.col, step.row);
    ctx.fillStyle = '#f4d98c88';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawRoutes() {
  ctx.strokeStyle = '#c9ac7155';
  ctx.lineWidth = 4;
  ctx.setLineDash([2, 10]);
  ctx.lineCap = 'round';
  for (let i = 0; i < world.villages.length - 1; i += 1) {
    const a = tilePoint(world.villages[i].col, world.villages[i].row);
    const b = tilePoint(world.villages[i + 1].col, world.villages[i + 1].row);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawVillages(t: number) {
  world.villages.forEach((village, index) => {
    const tile = tileAt(village.col, village.row);
    if (!tile?.revealed) return;
    const point = tilePoint(village.col, village.row);
    const trust = state.villageBonds[village.name] ?? 0;
    ctx.fillStyle = '#05070a';
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + 8, 62, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    for (let h = 0; h < 5; h += 1) {
      const angle = (h / 5) * Math.PI * 2 + index;
      drawHouse(point.x + Math.cos(angle) * 30, point.y + Math.sin(angle) * 14, village.color);
    }
    if (trust) {
      ctx.fillStyle = '#f4d98c';
      ctx.font = '700 13px monospace';
      ctx.fillText('◆', point.x + 43, point.y - 31 + Math.sin(t * 2) * 2);
    }
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#05070a';
    ctx.lineWidth = 5;
    ctx.font = '700 18px Georgia';
    ctx.strokeText(village.name, point.x, point.y + 58);
    ctx.fillStyle = trust ? '#f7df97' : '#e8dfc5';
    ctx.fillText(village.name, point.x, point.y + 58);
  });
}

function drawHero(t: number) {
  const point = tilePoint(state.col, state.row);
  const y = point.y - 34 + Math.sin(t * 4) * 3;
  ctx.save();
  ctx.translate(point.x, y);
  ctx.rotate(t * 0.25);
  ctx.shadowBlur = 20;
  ctx.shadowColor = '#79e6ff';
  ctx.fillStyle = '#8ae8f4';
  ctx.strokeStyle = '#071017';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -29);
  ctx.lineTo(-27, 21);
  ctx.lineTo(27, 21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#d8fbff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -29);
  ctx.lineTo(0, 8);
  ctx.lineTo(-27, 21);
  ctx.moveTo(0, 8);
  ctx.lineTo(27, 21);
  ctx.stroke();
  ctx.restore();
}

function drawVignette() {
  const vignette = ctx.createRadialGradient(800, 470, 220, 800, 470, 900);
  vignette.addColorStop(0, 'transparent');
  vignette.addColorStop(1, '#02050ab0');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function diamond(x: number, y: number, fill: string, stroke: string) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 31);
  ctx.lineTo(x + 55, y);
  ctx.lineTo(x, y + 31);
  ctx.lineTo(x - 55, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTree(x: number, y: number, variation: number) {
  for (let i = 0; i < 2; i += 1) {
    ctx.strokeStyle = '#09120d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + (i - 0.5) * 18, y + 13);
    ctx.lineTo(x + (i - 0.5) * 18, y - 20 - variation % 9);
    ctx.stroke();
    ctx.fillStyle = i ? '#276349' : '#33795a';
    ctx.beginPath();
    ctx.arc(x + (i - 0.5) * 18, y - 14 - variation % 9, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawField(x: number, y: number) {
  ctx.strokeStyle = '#d0ba6f66';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 9 - 13, y + 12);
    ctx.lineTo(x + i * 9 + 13, y - 12);
    ctx.stroke();
  }
}

function drawRuin(x: number, y: number, glow: number) {
  ctx.strokeStyle = `rgba(194, 154, 235, ${0.65 + glow})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 18, y - 18, 36, 28);
  ctx.beginPath();
  ctx.moveTo(x - 25, y - 18);
  ctx.lineTo(x, y - 35);
  ctx.lineTo(x + 25, y - 18);
  ctx.stroke();
}

function drawPeak(x: number, y: number) {
  ctx.fillStyle = '#47545a';
  ctx.beginPath();
  ctx.moveTo(x - 34, y + 14);
  ctx.lineTo(x, y - 35);
  ctx.lineTo(x + 34, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#adb9b8';
  ctx.beginPath();
  ctx.moveTo(x, y - 35);
  ctx.lineTo(x + 11, y - 20);
  ctx.lineTo(x - 9, y - 23);
  ctx.closePath();
  ctx.fill();
}

function drawHouse(x: number, y: number, color: string) {
  ctx.fillStyle = '#a88e64';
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

function createWorld(seed: number) {
  const prng = new PRNG(seed);
  const villages: Village[] = [
    { name: 'Briarwake', need: 'provisions', col: 1, row: 7, color: '#efb65d' },
    { name: 'Orchard Fold', need: 'timber', col: 3, row: 2, color: '#df6f91' },
    { name: 'Grey Reed', need: 'provisions', col: 7, row: 1, color: '#68c9af' },
    { name: 'Millhollow', need: 'timber', col: 9, row: 5, color: '#6bb6e8' },
    { name: 'Tallow End', need: 'provisions', col: 5, row: 7, color: '#a78de8' },
    { name: 'Saint Vey', need: 'timber', col: 10, row: 8, color: '#d9d36e' }
  ];
  const tiles: Tile[][] = Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: COLS }, (_, col) => {
      const variation = Math.floor(prng.next() * 100);
      let terrain: Terrain = variation < 26 ? 'forest' : variation < 45 ? 'field' : variation < 56 ? 'ruin' : 'meadow';
      if (variation > 94) terrain = 'water';
      if (variation > 88 && variation <= 94) terrain = 'peak';
      const village = villages.find((entry) => entry.col === col && entry.row === row);
      if (village) terrain = 'village';
      return { col, row, terrain, variation, revealed: state.discovered.includes(`${col},${row}`) };
    })
  );
  villages.forEach((village) => {
    tiles[village.row][village.col].terrain = 'village';
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tile = tileAtIn(tiles, village.col + dc, village.row + dr);
      if (tile && tile.terrain === 'water') tile.terrain = 'meadow';
    }
  });
  return { tiles, villages };
}

function revealAround(col: number, row: number) {
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const tile = tileAt(col + dc, row + dr);
      if (tile) tile.revealed = true;
    }
  }
}

function findPath(startCol: number, startRow: number, targetCol: number, targetRow: number) {
  const queue = [{ col: startCol, row: startRow }];
  const came = new Map<string, string | null>([[`${startCol},${startRow}`, null]]);
  while (queue.length) {
    const current = queue.shift()!;
    if (current.col === targetCol && current.row === targetRow) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { col: current.col + dc, row: current.row + dr };
      const key = `${next.col},${next.row}`;
      const tile = tileAt(next.col, next.row);
      if (tile && isPassable(tile) && !came.has(key)) {
        came.set(key, `${current.col},${current.row}`);
        queue.push(next);
      }
    }
  }
  const targetKey = `${targetCol},${targetRow}`;
  if (!came.has(targetKey)) return [];
  const result: { col: number; row: number }[] = [];
  let key: string | null = targetKey;
  while (key && key !== `${startCol},${startRow}`) {
    const [col, row] = key.split(',').map(Number);
    result.unshift({ col, row });
    key = came.get(key) ?? null;
  }
  return result;
}

function tileFromPointer(event: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  let nearest: Tile | null = null;
  let nearestDistance = Infinity;
  for (const tile of world.tiles.flat()) {
    const point = tilePoint(tile.col, tile.row);
    const distance = Math.abs(x - point.x) / 55 + Math.abs(y - point.y) / 31;
    if (distance < nearestDistance && distance < 1.15) {
      nearest = tile;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function tilePoint(col: number, row: number) {
  return { x: 790 + (col - row) * 58, y: 145 + (col + row) * 31 };
}

function tileAt(col: number, row: number) {
  return row >= 0 && row < ROWS && col >= 0 && col < COLS ? world.tiles[row][col] : null;
}

function tileAtIn(tiles: Tile[][], col: number, row: number) {
  return row >= 0 && row < ROWS && col >= 0 && col < COLS ? tiles[row][col] : null;
}

function villageAt(col: number, row: number) {
  return world.villages.find((village) => village.col === col && village.row === row);
}

function isPassable(tile: Tile) {
  return tile.terrain !== 'water' && tile.terrain !== 'peak';
}

function tileKey(tile: Tile) {
  return `${tile.col},${tile.row}`;
}

function freshState(): GameState {
  return {
    seed: Math.floor(10000 + Math.random() * 89999),
    col: 1, row: 7, age: 18, heir: 1, stamina: 8, maxStamina: 8,
    provisions: 7, timber: 3, relics: 0, reputation: 10, legacy: 0, moves: 0, bonds: 0,
    visited: [], discovered: [], villageBonds: {}, alive: true
  };
}

function loadState() {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) return { ...freshState(), ...JSON.parse(saved) } as GameState;
  } catch {
    localStorage.removeItem(SAVE_KEY);
  }
  return freshState();
}

function save() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function addLog(message: string) {
  state.visited.unshift(`${state.age}y — ${message}`);
  state.visited = state.visited.slice(0, 7);
  if (state.visited.length > 7) state.visited.pop();
}

function renderLog() {
  q('.log').innerHTML = state.visited.map((entry) => `<p>${escapeHtml(entry)}</p>`).join('');
}

function nudge(message: string) {
  const label = q<HTMLElement>('.tile-copy');
  label.textContent = message;
  label.classList.remove('nudge');
  void label.offsetWidth;
  label.classList.add('nudge');
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
