import './style.css';
import { ChiptuneSynth } from './audio/synth';
import { PRNG } from './sim/prng';

type Terrain = 'meadow' | 'forest' | 'field' | 'ruin' | 'hill' | 'water';
type Tile = { x: number; y: number; terrain: Terrain; seen: boolean; marked: boolean; tone: number };
type Villager = { name: string; role: 'Caretaker' | 'Wanderer' | 'Worker'; mood: number; token: string };
type Village = { x: number; y: number; name: string; trust: number; need: 'grain' | 'timber' | 'stories'; population: number; villagers: Villager[] };
type Save = {
  seed: number;
  x: number;
  y: number;
  age: number;
  heir: number;
  stamina: number;
  maxStamina: number;
  grain: number;
  timber: number;
  relics: number;
  reputation: number;
  legacy: number;
  trust: Record<string, number>;
  discovered: string[];
  log: string[];
  alive: boolean;
};

const ROWS = 13;
const COLS = 17;
const SAVE_KEY = 'ember-atlas-reset-v2';
const synth = new ChiptuneSynth();
const introTrack = new Audio(new URL('assets/intro-1min20-narration-music.mp3', document.baseURI).href);
introTrack.loop = true;
introTrack.volume = 0.42;
const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing app root');

const shell = document.createElement('main');
shell.className = 'shell';
const canvas = document.createElement('canvas');
canvas.width = 1800;
canvas.height = 1080;
canvas.className = 'world';
const ctx = canvas.getContext('2d')!;

shell.innerHTML = `
  <header>
    <div class="title-lockup">
      <span>A LIFE BUILDS A WORLD</span>
      <h1>Ember Atlas</h1>
    </div>
    <div class="seed">Seed <strong id="seed"></strong></div>
    <nav>
      <button id="sound">Sound</button>
      <button id="full">Fullscreen</button>
      <button id="reset">New seed</button>
    </nav>
  </header>

  <aside class="life-card">
    <div class="sigil" aria-hidden="true"><i></i></div>
    <div class="life-meta">
      <span>HEIR <b id="heir"></b></span>
      <strong><b id="age"></b> <small>YEARS OLD</small></strong>
      <div class="life-line"><i id="lifeBar"></i></div>
    </div>
    <div class="meters">
      <div><span>Stamina</span><b id="stamina"></b></div>
      <div><span>Grain</span><b id="grain"></b></div>
      <div><span>Timber</span><b id="timber"></b></div>
      <div><span>Relics</span><b id="relics"></b></div>
      <div><span>Reputation</span><b id="reputation"></b></div>
      <div><span>Legacy</span><b id="legacy"></b></div>
    </div>
  </aside>

  <aside class="memory-card">
    <span class="eyebrow">THE MEMORY OF THIS PLACE</span>
    <h2>What will survive you?</h2>
    <p class="memory-copy">Every choice leaves a mark. Every heir enters an older, stranger world.</p>
    <div class="memory-goals">
      <div><span>A name carried 5 years</span><b id="nameGoal"></b><i><em id="nameBar"></em></i></div>
      <div><span>Places that trust you</span><b id="bondGoal"></b><i><em id="bondBar"></em></i></div>
      <div><span>Relics brought home</span><b id="relicGoal"></b><i><em id="relicBar"></em></i></div>
    </div>
  </aside>

  <section class="place-card">
    <span id="placeKind">EDGE OF THE KNOWN</span>
    <h2 id="placeName">The empty road</h2>
    <p id="placeCopy">Choose a direction. The world remembers where you step.</p>
  </section>

  <aside class="log-card">
    <span>THIS LIFE</span>
    <div id="log"></div>
  </aside>

  <div class="controls">
    <button id="camp" class="primary">Rest a year</button>
    <button id="interact">Approach</button>
    <span>Click the world · WASD / arrows · E approach · C rest</span>
  </div>

  <section id="event" class="modal" hidden>
    <article>
      <span class="eyebrow">THE WORLD ASKS</span>
      <h2 id="eventTitle"></h2>
      <p id="eventCopy"></p>
      <div id="choices"></div>
    </article>
  </section>

  <section id="ending" class="modal" hidden>
    <article class="ending-card">
      <span class="eyebrow">THE SEED REMAINS</span>
      <h2 id="endingTitle">A life leaves a shape.</h2>
      <p id="endingCopy"></p>
      <div class="ending-actions">
        <button id="carryOn">Continue this life</button>
        <button id="newHeir" class="primary">Begin the next heir</button>
      </div>
    </article>
  </section>
`;
shell.append(canvas);
app.replaceChildren(shell);

const q = <T extends HTMLElement>(selector: string) => shell.querySelector<T>(selector)!;
const seedText = q<HTMLElement>('#seed');
const eventModal = q<HTMLElement>('#event');
const endingModal = q<HTMLElement>('#ending');
let state = loadSave();
let world = createWorld(state.seed);
let path: { x: number; y: number }[] = [];
let keys = new Set<string>();
let previous = performance.now();
let stepClock = 0;
let eventOpen = false;
let pulse = 0;
let campGlow = 0;

seedText.textContent = String(state.seed);

q<HTMLButtonElement>('#sound').onclick = () => {
  if (q<HTMLButtonElement>('#sound').textContent === 'Sound') {
    synth.start();
    void introTrack.play().catch(() => undefined);
    q<HTMLButtonElement>('#sound').textContent = 'Sound on';
  } else {
    synth.stop();
    introTrack.pause();
    q<HTMLButtonElement>('#sound').textContent = 'Sound';
  }
};
q<HTMLButtonElement>('#full').onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void shell.requestFullscreen();
};
q<HTMLButtonElement>('#reset').onclick = () => {
  if (!confirm('Leave this seed behind and begin a new one?')) return;
  localStorage.removeItem(SAVE_KEY);
  state = newSave();
  world = createWorld(state.seed);
  path = [];
  addLog('A new seed opens in the dark.');
  seedText.textContent = String(state.seed);
  save();
  update();
};
q<HTMLButtonElement>('#camp').onclick = camp;
q<HTMLButtonElement>('#interact').onclick = approach;
q<HTMLButtonElement>('#carryOn').onclick = () => endingModal.hidden = true;
q<HTMLButtonElement>('#newHeir').onclick = beginHeir;

canvas.addEventListener('pointerdown', (event) => {
  if (eventOpen) return;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * canvas.width / rect.width;
  const y = (event.clientY - rect.top) * canvas.height / rect.height;
  let nearest: Tile | null = null;
  let distance = Infinity;
  for (const tile of world.tiles.flat()) {
    if (!tile.seen) continue;
    const p = pointFor(tile.x, tile.y);
    const d = Math.abs(x - p.x) / 64 + Math.abs(y - p.y) / 35;
    if (d < distance) { nearest = tile; distance = d; }
  }
  if (nearest && distance < 1.25) path = findPath(state.x, state.y, nearest.x, nearest.y);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (key === 'c') camp();
  if (key === 'e') approach();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('beforeunload', save);

addLog(`Heir ${state.heir} enters an old world.`);
revealAround(state.x, state.y);
update();
requestAnimationFrame(frame);

function frame(now: number) {
  const dt = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  pulse += dt;
  stepClock += dt;
  campGlow = Math.max(0, campGlow - dt);
  if (!eventOpen && state.alive) {
    updateMovement(dt);
    if (path.length && stepClock > 0.16) {
      stepClock = 0;
      const next = path.shift()!;
      stepTo(next.x, next.y);
    }
  }
  draw(pulse);
  requestAnimationFrame(frame);
}

function updateMovement(dt: number) {
  let dx = 0;
  let dy = 0;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (!dx && !dy) return;
  path = [];
  if (dt && stepClock > 0.14) {
    stepClock = 0;
    stepTo(state.x + dx, state.y + dy);
  }
}

function stepTo(x: number, y: number) {
  const tile = world.tiles[y]?.[x];
  if (!tile) { path = []; return; }
  if (!passable(tile)) { path = []; addLog(tile.terrain === 'water' ? 'The water closes the road.' : 'The ridge will not hold a road.'); return; }
  if (state.stamina <= 0) { path = []; openMoment('Too tired to continue', 'The road is still here. Your body can be elsewhere for a while.'); return; }
  state.x = x;
  state.y = y;
  state.stamina -= 1;
  state.legacy = Math.max(0, state.legacy - 0.15);
  revealAround(x, y);
  tile.marked = true;
  if (!state.discovered.includes(`${x},${y}`)) {
    state.discovered.push(`${x},${y}`);
    discover(tile);
  }
  if (world.villageAt(x, y)) showPlace(world.villageAt(x, y)!);
  else showTile(tile);
  save();
  update();
}

function discover(tile: Tile) {
  state.reputation += 1;
  state.legacy += 1.5;
  if (tile.terrain === 'forest') {
    state.timber += 2;
    addLog('You gather two lengths of fallen timber.');
  } else if (tile.terrain === 'field') {
    state.grain += 2;
    addLog('A neglected field yields two grain.');
  } else if (tile.terrain === 'ruin') {
    state.relics += 1;
    state.legacy += 8;
    addLog('You return from the ruin carrying a relic.');
    synth.dieRoll();
  } else if (tile.terrain === 'meadow' && tile.tone % 11 === 0) {
    randomMoment();
  }
}

function randomMoment() {
  const roll = new PRNG(state.seed + state.age * 31 + state.x * 5 + state.y * 7).nextInt(0, 2);
  if (roll === 0) openMoment('A cart in the rain', 'A family cart has come apart beside the path. Work can be repaid by friendship—or convenience.', [
    choice('Help for free', '+5 reputation · +4 legacy', () => { state.reputation += 5; state.legacy += 4; }),
    choice('Ask for supplies', '+3 grain · -2 reputation', () => { state.grain += 3; state.reputation -= 2; })
  ]);
  if (roll === 1) openMoment('The child on the hill', 'A child follows you through the grass. They know a safer road, but not a faster one.', [
    choice('Walk the safer road', '+1 reputation · conserve stamina', () => { state.reputation += 1; state.stamina = Math.min(state.maxStamina, state.stamina + 2); }),
    choice('Climb the high road', '+1 relic chance · lose stamina', () => { state.stamina = Math.max(0, state.stamina - 2); state.relics += 1; state.legacy += 5; })
  ]);
  if (roll === 2) openMoment('The old bell', 'An abandoned bell has sunk halfway into the meadow. It remembers being heard.', [
    choice('Ring it once', '+8 legacy · draw attention', () => { state.legacy += 8; state.reputation += 3; }),
    choice('Let it sleep', '+2 grain · leave no trace', () => { state.grain += 2; })
  ]);
}

function camp() {
  if (eventOpen) return;
  campGlow = 1;
  if (state.grain > 0) {
    state.grain -= 1;
  } else {
    state.reputation = Math.max(0, state.reputation - 2);
    state.legacy = Math.max(0, state.legacy - 2);
    addLog('You sleep hungry. The road subtracts a little from your name.');
  }
  state.stamina = state.maxStamina;
  state.age += 1;
  state.maxStamina = Math.max(5, 8 - Math.floor(Math.max(0, state.age - 45) / 5));
  const illness = 0.015 + Math.max(0, state.age - 48) * 0.012;
  const accident = new PRNG(state.seed + state.age * 109 + state.heir * 17).next();
  if (state.age >= 70 || accident < illness) {
    die();
  } else {
    addLog(`You wake at ${state.age}. The camp remains marked in the seed.`);
  }
  save();
  update();
}

function die() {
  state.alive = false;
  state.legacy += 10 + Math.floor(state.reputation / 3);
  endingModal.hidden = false;
  q('#endingTitle').textContent = state.age >= 70 ? 'You lived a full life.' : 'The road took you early.';
  q('#endingCopy').textContent = `Heir ${state.heir} ends at ${state.age}. The world keeps ${state.legacy.toFixed(0)} legacy, every bond, and every place discovered.`;
  addLog(`Heir ${state.heir} ends at ${state.age}.`);
  eventOpen = true;
  save();
  update();
}

function beginHeir() {
  state.heir += 1;
  state.age = 18;
  state.alive = true;
  state.stamina = state.maxStamina = 8;
  state.grain = Math.max(4, Math.ceil(state.grain * 0.7));
  state.timber = Math.max(2, Math.ceil(state.timber * 0.7));
  state.reputation = Math.max(8, Math.floor(state.reputation * 0.8));
  state.x = 1;
  state.y = 10;
  world = createWorld(state.seed);
  revealAround(state.x, state.y);
  path = [];
  endingModal.hidden = true;
  eventOpen = false;
  addLog(`Heir ${state.heir} begins with the world's old memory.`);
  save();
  update();
}

function approach() {
  if (eventOpen) return;
  const village = world.villageAt(state.x, state.y);
  if (village) openVillage(village);
  else if (world.tiles[state.y][state.x].terrain === 'ruin') openRuin();
  else openLocalMoment();
}

function openVillage(village: Village) {
  const trust = state.trust[village.name] ?? 0;
  if (trust === 0) {
    openMoment(village.name, `${village.name} keeps its own weather and grief. It needs ${village.need}.`, [
      choice(`Share ${village.need}`, costDetail(village.need), () => {
        if (village.need === 'grain' && state.grain < 2) return noChoice('You need 2 grain.');
        if (village.need === 'timber' && state.timber < 2) return noChoice('You need 2 timber.');
        if (village.need === 'grain') state.grain -= 2;
        else state.timber -= 2;
        bond(village);
      }),
      choice('Offer a story', 'No materials · +3 reputation · +3 legacy', () => { state.reputation += 3; state.legacy += 3; }),
      choice('Work until dusk', '-2 stamina · +1 trust · +5 legacy', () => {
        if (state.stamina < 2) return noChoice('Rest before working.');
        state.stamina -= 2;
        bond(village);
      })
    ]);
  } else if (trust === 1) {
    openMoment(`${village.name} remembers`, 'People greet you by name. The village can trade or open a route.', [
      choice('Trade at the waterline', '-2 timber · +4 grain · +3 legacy', () => trade(village)),
      choice('Ask for the hidden road', 'Reveal a ruin · +1 relic · +4 legacy', () => {
        const ruin = world.tiles.flat().find((tile) => tile.terrain === 'ruin' && !tile.seen);
        if (ruin) revealAround(ruin.x, ruin.y);
        state.relics += 1;
        state.legacy += 4;
        addLog(`${village.name} shares a road no map can hold.`);
      }),
      choice('Leave a family name', '+1 reputation · +2 legacy', () => { state.reputation += 1; state.legacy += 2; })
    ]);
  } else {
    openMoment(`${village.name} holds a place for you`, 'The bond is old enough to shape the road. Ask for rest, trade, or news.', [
      choice('Rest beneath the bells', 'Restore stamina · -1 grain', () => {
        if (state.grain < 1) return noChoice('The village cannot feed you.');
        state.grain -= 1;
        state.stamina = state.maxStamina;
      }),
      choice('Trade stories', '+2 reputation · +5 legacy', () => { state.reputation += 2; state.legacy += 5; }),
      choice('Place a long memory', '+12 legacy · deepen the bond', () => { state.legacy += 12; })
    ]);
  }
}

function bond(village: Village) {
  state.trust[village.name] = 1;
  state.reputation += 5;
  state.legacy += 12;
  village.trust = 1;
  addLog(`${village.name} begins to trust you.`);
  synth.click();
}

function trade(village: Village) {
  if (state.timber < 2) return noChoice('The waterline needs 2 timber.');
  state.timber -= 2;
  state.grain += 4;
  state.legacy += 3;
  addLog(`${village.name} trades grain for timber.`);
}

function openRuin() {
  openMoment('The geometry beneath', 'The ruin turns a question toward you. It offers power, memory, or silence.', [
    choice('Study the carved wheel', '-1 grain · +10 legacy', () => {
      if (state.grain < 1) return noChoice('Take one grain to the chamber.');
      state.grain -= 1;
      state.legacy += 10;
    }),
    choice('Carry a piece outward', '+1 relic · -1 stamina', () => { state.relics += 1; state.stamina = Math.max(0, state.stamina - 1); state.legacy += 4; }),
    choice('Leave it whole', '+3 reputation', () => { state.reputation += 3; })
  ]);
}

function openLocalMoment() {
  const tile = world.tiles[state.y][state.x];
  openMoment(tile.terrain === 'forest' ? 'A clearing listens' : tile.terrain === 'field' ? 'The crop has a history' : 'The road waits',
    'Not every place needs to become an event. Some places become a longer kind of memory.',
    [
      choice('Settle for a moment', '+2 stamina · -1 grain', () => {
        if (state.grain < 1) return noChoice('You need one grain.');
        state.grain -= 1;
        state.stamina = Math.min(state.maxStamina, state.stamina + 2);
      }),
      choice('Mark the path', '+4 legacy · make this return easier', () => { state.legacy += 4; tile.marked = true; }),
      choice('Keep moving', 'No cost', () => {})
    ]);
}

function choice(label: string, detail: string, apply: () => void) {
  return { label, detail, apply };
}

function openMoment(title: string, copy: string, choices: { label: string; detail: string; apply: () => void }[] = []) {
  eventOpen = true;
  path = [];
  eventModal.hidden = false;
  q('#eventTitle').textContent = title;
  q('#eventCopy').textContent = copy;
  const holder = q('#choices');
  holder.replaceChildren();
  choices.forEach((item) => {
    const button = document.createElement('button');
    button.innerHTML = `<strong>${item.label}</strong><span>${item.detail}</span>`;
    button.onclick = () => {
      item.apply();
      closeMoment();
      save();
      update();
      checkLegacy();
    };
    holder.append(button);
  });
}

function closeMoment() {
  eventOpen = false;
  eventModal.hidden = true;
}

function noChoice(message: string) {
  q('#eventCopy').textContent = message;
  synth.click();
}

function costDetail(resource: 'grain' | 'timber' | 'stories') {
  return resource === 'stories' ? '-1 reputation · +6 legacy' : `-2 ${resource} · +12 legacy`;
}

function checkLegacy() {
  const bound = Object.values(state.trust).filter((value) => value >= 1).length;
  if (state.legacy >= 100 && bound >= 5 && state.relics >= 4) {
    endingModal.hidden = false;
    q('#endingTitle').textContent = 'The seed has become yours.';
    q('#endingCopy').textContent = 'Five places remember you. Four relics belong to the road. Your heir can carry this world toward an inheritance no one can erase.';
  }
}

function update() {
  q('#seed').textContent = String(state.seed);
  q('#heir').textContent = String(state.heir);
  q('#age').textContent = String(state.age);
  q('#stamina').textContent = `${state.stamina}/${state.maxStamina}`;
  q('#grain').textContent = String(state.grain);
  q('#timber').textContent = String(state.timber);
  q('#relics').textContent = String(state.relics);
  q('#reputation').textContent = String(state.reputation);
  q('#legacy').textContent = String(Math.floor(state.legacy));
  q('#lifeBar').style.width = `${Math.max(0, Math.min(100, (state.age - 18) / 52 * 100))}%`;
  q('#nameGoal').textContent = `${Math.min(5, Math.floor(state.age / 18))}/5`;
  q('#nameBar').style.width = `${Math.min(100, (state.age / 18) * 20)}%`;
  const bound = Object.values(state.trust).filter((value) => value >= 1).length;
  q('#bondGoal').textContent = `${bound}/5`;
  q('#bondBar').style.width = `${Math.min(100, bound * 20)}%`;
  q('#relicGoal').textContent = `${Math.min(4, state.relics)}/4`;
  q('#relicBar').style.width = `${Math.min(100, state.relics * 25)}%`;
  q('#log').innerHTML = state.log.slice(0, 8).map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  showPlace(world.villageAt(state.x, state.y) ?? null);
  checkLegacy();
}

function showPlace(village: Village | null) {
  if (village) {
    q('#placeKind').textContent = 'LIVING PLACE';
    q('#placeName').textContent = village.name;
    q('#placeCopy').textContent = `${village.population} people · Needs ${village.need} · Press E to approach`;
  } else {
    showTile(world.tiles[state.y][state.x]);
  }
}

function showTile(tile: Tile) {
  const copy: Record<Terrain, [string, string]> = {
    meadow: ['COMMON GROUND', 'Quiet grass. The road remembers your footprints.'],
    forest: ['OLD-GROWTH EDGE', 'Fallen wood waits beneath the leaves.'],
    field: ['WORKED EARTH', 'The field still gives grain to careful hands.'],
    ruin: ['FORGOTTEN SITE', 'One shape remains under the earth. Press E to approach.'],
    hill: ['HIGH GROUND', 'A hard road, but a clear view.'],
    water: ['BLACK WATER', 'No crossing is possible here.']
  };
  const [name, detail] = copy[tile.terrain];
  q('#placeKind').textContent = name;
  q('#placeName').textContent = name === 'COMMON GROUND' ? 'Open country' : name.toLowerCase();
  q('#placeCopy').textContent = detail;
}

function revealAround(x: number, y: number) {
  for (let yy = y - 2; yy <= y + 2; yy += 1) {
    for (let xx = x - 2; xx <= x + 2; xx += 1) {
      if (world.tiles[yy]?.[xx]) world.tiles[yy][xx].seen = true;
    }
  }
}

function findPath(sx: number, sy: number, tx: number, ty: number) {
  const queue = [{ x: sx, y: sy }];
  const from = new Map<string, string | null>([[`${sx},${sy}`, null]]);
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur.x === tx && cur.y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: cur.x + dx, y: cur.y + dy };
      const key = `${next.x},${next.y}`;
      const tile = world.tiles[next.y]?.[next.x];
      if (tile && tile.seen && passable(tile) && !from.has(key)) {
        from.set(key, `${cur.x},${cur.y}`);
        queue.push(next);
      }
    }
  }
  const target = `${tx},${ty}`;
  if (!from.has(target)) return [];
  const result: { x: number; y: number }[] = [];
  let key: string | null = target;
  while (key && key !== `${sx},${sy}`) {
    const [x, y] = key.split(',').map(Number);
    result.unshift({ x, y });
    key = from.get(key) ?? null;
  }
  return result;
}

function passable(tile: Tile) {
  return tile.terrain !== 'water' && tile.terrain !== 'hill';
}

function createWorld(seed: number) {
  const prng = new PRNG(seed);
  const tileRows: Tile[][] = [];
  for (let y = 0; y < ROWS; y += 1) {
    const row: Tile[] = [];
    for (let x = 0; x < COLS; x += 1) {
      const r = prng.nextInt(0, 99);
      let terrain: Terrain = r < 24 ? 'forest' : r < 39 ? 'field' : r < 47 ? 'ruin' : r > 92 ? 'hill' : r > 87 ? 'water' : 'meadow';
      if (x === 0 || y === ROWS - 1) terrain = 'meadow';
      row.push({ x, y, terrain, seen: false, marked: false, tone: r });
    }
    tileRows.push(row);
  }
  const villages: Village[] = [
    village(2, 10, 'Briarwake', 'grain', prng),
    village(5, 3, 'Orchard Fold', 'timber', prng),
    village(9, 8, 'Grey Reed', 'stories', prng),
    village(12, 4, 'Millhollow', 'grain', prng),
    village(14, 10, 'Tallow End', 'timber', prng)
  ];
  villages.forEach((village) => { tileRows[village.y][village.x].terrain = 'meadow'; });
  return {
    tiles: tileRows,
    villages,
    villageAt(x: number, y: number) { return villages.find((village) => village.x === x && village.y === y); }
  };
}

function village(x: number, y: number, name: string, need: 'grain' | 'timber' | 'stories', prng: PRNG): Village {
  const roles: Villager['role'][] = ['Caretaker', 'Wanderer', 'Worker'];
  return {
    x, y, name, need, trust: 0, population: prng.nextInt(18, 42),
    villagers: roles.map((role, i) => ({ name: 'Placeholder Person', role, mood: prng.nextInt(35, 80), token: ['◆', '●', '■'][i] }))
  };
}

function pointFor(x: number, y: number) {
  return { x: 900 + (x - y) * 58, y: 180 + (x + y) * 31 };
}

function draw(t: number) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const sky = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  sky.addColorStop(0, '#091827');
  sky.addColorStop(.52, '#171023');
  sky.addColorStop(1, '#071d18');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawDust(t);
  for (const tile of world.tiles.flat()) drawTile(tile, t);
  drawRoutes();
  for (const village of world.villages) drawVillage(village, t);
  drawHero(t);
  if (campGlow > 0) drawCamp();
  drawVignette();
}

function drawDust(t: number) {
  ctx.fillStyle = '#82c8c455';
  for (let i = 0; i < 38; i += 1) {
    const x = (i * 241 + t * (5 + i % 4)) % canvas.width;
    const y = (i * 137 + Math.sin(t + i) * 12) % canvas.height;
    ctx.globalAlpha = .12 + (i % 4) * .05;
    ctx.fillRect(x, y, i % 5 === 0 ? 3 : 1.5, i % 5 === 0 ? 3 : 1.5);
  }
  ctx.globalAlpha = 1;
}

function drawTile(tile: Tile, t: number) {
  const p = pointFor(tile.x, tile.y);
  if (!tile.seen) { diamond(p.x, p.y, '#050b12', '#151f27'); return; }
  const dist = Math.hypot(tile.x - state.x, tile.y - state.y);
  const colors: Record<Terrain, string> = {
    meadow: '#213b30', forest: '#16372b', field: '#4b482b', ruin: '#3c3445', hill: '#26343a', water: '#173d4b'
  };
  diamond(p.x, p.y, colors[tile.terrain], dist < 2.2 ? '#a5c8b966' : '#7d938c33');
  if (tile.terrain === 'forest') drawTree(p.x, p.y, tile.tone);
  if (tile.terrain === 'field') drawField(p.x, p.y);
  if (tile.terrain === 'ruin') drawRuin(p.x, p.y, t);
  if (tile.terrain === 'hill') drawHill(p.x, p.y);
  if (tile.terrain === 'water') drawWater(p.x, p.y, t);
  if (tile.marked) {
    ctx.strokeStyle = '#e4c77a88';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function diamond(x: number, y: number, fill: string, stroke: string) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 32);
  ctx.lineTo(x + 58, y);
  ctx.lineTo(x, y + 32);
  ctx.lineTo(x - 58, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTree(x: number, y: number, tone: number) {
  ctx.fillStyle = '#09120d';
  ctx.fillRect(x - 2, y - 7, 4, 18);
  ctx.fillStyle = tone % 2 ? '#32684c' : '#294e3c';
  ctx.beginPath();
  ctx.arc(x, y - 11, 12, 0, Math.PI * 2);
  ctx.fill();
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

function drawRuin(x: number, y: number, t: number) {
  ctx.strokeStyle = `rgba(194,154,235,${.65 + Math.sin(t * 2) * .12})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 18, y - 18, 36, 28);
  ctx.beginPath();
  ctx.moveTo(x - 25, y - 18);
  ctx.lineTo(x, y - 35);
  ctx.lineTo(x + 25, y - 18);
  ctx.stroke();
}

function drawHill(x: number, y: number) {
  ctx.fillStyle = '#465257';
  ctx.beginPath();
  ctx.moveTo(x - 34, y + 15);
  ctx.lineTo(x, y - 36);
  ctx.lineTo(x + 34, y + 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#bdc5c1';
  ctx.beginPath();
  ctx.moveTo(x, y - 36);
  ctx.lineTo(x + 11, y - 21);
  ctx.lineTo(x - 9, y - 24);
  ctx.closePath();
  ctx.fill();
}

function drawWater(x: number, y: number, t: number) {
  ctx.strokeStyle = '#58aec166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + Math.sin(t + x) * 3);
  ctx.lineTo(x + 26, y + Math.sin(t + x) * 3);
  ctx.stroke();
}

function drawRoutes() {
  ctx.strokeStyle = '#c9ac7155';
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 9]);
  for (let i = 0; i < world.villages.length - 1; i += 1) {
    const a = pointFor(world.villages[i].x, world.villages[i].y);
    const b = pointFor(world.villages[i + 1].x, world.villages[i + 1].y);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawVillage(village: Village, t: number) {
  if (!world.tiles[village.y][village.x].seen) return;
  const p = pointFor(village.x, village.y);
  for (let i = 0; i < 6; i += 1) {
    const a = i / 6 * Math.PI * 2;
    drawHouse(p.x + Math.cos(a) * 34, p.y + Math.sin(a) * 16, i % 2 ? '#d69a64' : '#75a59a');
  }
  ctx.textAlign = 'center';
  ctx.font = '700 19px Georgia';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#05070a';
  ctx.strokeText(village.name, p.x, p.y + 55);
  ctx.fillStyle = (state.trust[village.name] ?? 0) ? '#efdc9a' : '#d9d1bd';
  ctx.fillText(village.name, p.x, p.y + 55);
  village.villagers.forEach((person, i) => {
    const a = t * (0.08 + i * .03) + i * 2;
    drawVillager(p.x + Math.cos(a) * (22 + i * 8), p.y + 12 + Math.sin(a) * 8, person);
  });
}

function drawHouse(x: number, y: number, color: string) {
  ctx.fillStyle = '#9d8461';
  ctx.strokeStyle = '#080a0d';
  ctx.lineWidth = 3;
  ctx.fillRect(x - 9, y - 8, 18, 15);
  ctx.strokeRect(x - 9, y - 8, 18, 15);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 8);
  ctx.lineTo(x, y - 21);
  ctx.lineTo(x + 12, y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawVillager(x: number, y: number, person: Villager) {
  ctx.fillStyle = person.role === 'Caretaker' ? '#e8a1b4' : person.role === 'Wanderer' ? '#86d1c1' : '#ddc28a';
  ctx.strokeStyle = '#080a0d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y - 4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 4, y + 10);
  ctx.moveTo(x, y);
  ctx.lineTo(x + 4, y + 10);
  ctx.stroke();
}

function drawHero(t: number) {
  const p = pointFor(state.x, state.y);
  ctx.save();
  ctx.translate(p.x, p.y - 38 + Math.sin(t * 4) * 3);
  ctx.rotate(t * .16);
  ctx.shadowBlur = 18;
  ctx.shadowColor = '#77dff0';
  ctx.fillStyle = '#90eafa';
  ctx.strokeStyle = '#07090e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -31);
  ctx.lineTo(-28, 22);
  ctx.lineTo(28, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ddfbff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -31);
  ctx.lineTo(0, 9);
  ctx.lineTo(-28, 22);
  ctx.moveTo(0, 9);
  ctx.lineTo(28, 22);
  ctx.stroke();
  ctx.restore();
}

function drawCamp() {
  const p = pointFor(state.x, state.y);
  const glow = ctx.createRadialGradient(p.x, p.y - 20, 2, p.x, p.y - 20, 160);
  glow.addColorStop(0, '#e9a864cc');
  glow.addColorStop(.25, '#c0704a55');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - 170, p.y - 180, 340, 340);
}

function drawVignette() {
  const v = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 300, canvas.width / 2, canvas.height / 2, 960);
  v.addColorStop(0, 'transparent');
  v.addColorStop(1, '#02050ab8');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function newSave(): Save {
  return {
    seed: Math.floor(10000 + Math.random() * 89999),
    x: 1, y: 10, age: 18, heir: 1, stamina: 8, maxStamina: 8,
    grain: 6, timber: 3, relics: 0, reputation: 10, legacy: 0,
    trust: {}, discovered: [], log: [], alive: true
  };
}

function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...newSave(), ...JSON.parse(raw) } as Save;
  } catch {
    localStorage.removeItem(SAVE_KEY);
  }
  return newSave();
}

function save() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function addLog(line: string) {
  state.log.unshift(`${state.age}y · ${line}`);
  state.log = state.log.slice(0, 8);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}
