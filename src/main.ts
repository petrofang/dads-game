import './style.css';
import { ChiptuneSynth } from './audio/synth';
import { runCascade } from './sim/commander';
import { defaultPlaybook } from './sim/playbook';
import { PRNG } from './sim/prng';
import { resolveQuiz } from './sim/quiz';
import { resolveStrikeZone } from './sim/strikeAtlas';
import { advanceHeir, createDefaultState, loadState, saveState, tickLife } from './sim/world';
import type { Commander, SaveState } from './types';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing app root');

const quizQuestions = [
  'Do you favor precision over force?',
  'Do you prefer fast decisions?',
  'Do you enjoy rigid structure?',
  'Do you trust spontaneous plans?',
  'Do you value stable defense?',
  'Do you seek adaptable roles?',
  'Do you keep calm under pressure?',
  'Do you like aggressive openings?'
];

const lockedSolids = ['Octahedron', 'Dodecahedron', 'Icosahedron', 'Sphere'];
const synth = new ChiptuneSynth();
let save: SaveState = loadState() ?? createDefaultState();
let phase: 'quiz' | 'map' | 'playbook' | 'combat' | 'legacy' = 'quiz';
let order: 'hold' | 'charge' | 'flank' = 'hold';
let answers: boolean[] = [];
let quizSummary = '';
let selectedVillage = 0;
let zoom: 'realm' | 'village' | 'street' = 'realm';
let playbook = structuredClone(defaultPlaybook);
let eventFeed: string[] = [];
let selectedCommander = 0;
let enemies = [30, 30, 30, 30];
let hitStopScale = 1;
let hitStopUntil = 0;
let ageAccumulator = 0;
let renderT = 0;

const panel = document.createElement('div');
panel.className = 'panel';
const viewport = document.createElement('canvas');
viewport.width = 1080;
viewport.height = 720;
const context = viewport.getContext('2d');
if (!context) throw new Error('No 2D context');
const ctx: CanvasRenderingContext2D = context;

app.append(panel, viewport);
renderPanel();

window.setInterval(() => saveState(save), 1500);
window.addEventListener('beforeunload', () => saveState(save));
window.addEventListener('pointerdown', () => synth.start(), { once: true });

let last = performance.now();
requestAnimationFrame(function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
});

function update(dt: number) {
  renderT += dt;
  if (hitStopUntil > performance.now()) {
    hitStopScale = 0.25;
  } else {
    hitStopScale = 1;
  }

  if (phase !== 'legacy') {
    const scaled = dt * hitStopScale;
    ageAccumulator += (scaled * save.speed) / 120;
    if (ageAccumulator >= 0.25) {
      save.legacy = tickLife(save.legacy, ageAccumulator, new PRNG(save.seed.value + Math.floor(save.legacy.age * 100)));
      ageAccumulator = 0;
      if (!save.legacy.alive) {
        phase = 'legacy';
        eventFeed.unshift('☠️ Death marked on world seed');
        renderPanel();
      }
    }
  }
}

function draw() {
  drawPlexus();
  if (phase === 'quiz') drawQuiz();
  if (phase === 'map') drawMap();
  if (phase === 'playbook') drawPlaybook();
  if (phase === 'combat') drawCombat();
  if (phase === 'legacy') drawLegacy();
}

function drawPlexus() {
  ctx.fillStyle = '#070711';
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  for (let i = 0; i < 28; i += 1) {
    const x = ((i * 193 + renderT * 40) % (viewport.width + 140)) - 70;
    const y = ((i * 101 + renderT * 28) % (viewport.height + 160)) - 80;
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = ['#7f5bd3', '#d349c4', '#38bdc8'][i % 3];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 70, y + 26);
    ctx.lineTo(x + 20, y + 90);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawQuiz() {
  ctx.strokeStyle = '#101010';
  drawWireTetra(220, 350, 130, '#71e5ff');
  drawWireCube(470, 340, 140, '#ffaa64');
  ctx.fillStyle = '#d7e8ff';
  ctx.fillText('Tetrahedron', 170, 500);
  ctx.fillText('Cube', 430, 500);
  lockedSolids.forEach((s, i) => {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#8f8f8f';
    ctx.strokeRect(700 + i * 90, 280, 70, 70);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#b9bbcc';
    ctx.fillText(s, 690 + i * 90, 370);
  });
}

function drawMap() {
  const tileSize = zoom === 'realm' ? 42 : zoom === 'village' ? 60 : 90;
  const ox = 120;
  const oy = 90;
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 11; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#22314d' : '#1f2b40';
      ctx.fillRect(ox + x * tileSize, oy + y * tileSize, tileSize - 2, tileSize - 2);
    }
  }

  save.seed.villages.forEach((v, i) => {
    const vx = ox + v.x * 10 * tileSize * 0.8;
    const vy = oy + v.y * 7 * tileSize * 0.8;
    ctx.strokeStyle = '#101010';
    ctx.lineWidth = 3;
    ctx.fillStyle = i === selectedVillage ? '#f3a5ff' : '#76dcff';
    ctx.beginPath();
    ctx.arc(vx, vy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  if (zoom !== 'realm') drawSpidergram(save.seed.villages[selectedVillage].resources, 840, 220);
}

function drawPlaybook() {
  ctx.strokeStyle = '#d9eeff';
  ctx.strokeRect(130, 120, 520, 360);
  for (let i = 0; i < 6; i += 1) {
    const y = 155 + i * 55;
    ctx.fillStyle = i === playbook.selectedPlay ? '#f3a5ff' : '#b9dcff';
    ctx.fillText(`${playbook.plays[i].name} A${playbook.plays[i].aggression} T${playbook.plays[i].timing} S${playbook.plays[i].spacing}`, 160, y);
    ctx.strokeStyle = '#4f5f8c';
    ctx.beginPath();
    ctx.arc(390 + i * 28, 330, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawCombat() {
  for (let i = 0; i < enemies.length; i += 1) {
    const x = 690 + i * 85;
    const y = 280 + Math.sin(renderT * 3 + i) * 6;
    drawStick(x, y, '#ffd6a8');
    ctx.fillStyle = '#ffd6a8';
    ctx.fillRect(x - 20, y - 70, enemies[i], 6);
  }
  for (let i = 0; i < save.commanders.length; i += 1) {
    const x = 230 + i * 120;
    const y = 430 + Math.sin(renderT * 2 + i) * 6;
    drawStick(x, y, '#9de0ff');
  }
}

function drawLegacy() {
  ctx.fillStyle = '#d6dfff';
  ctx.font = '24px sans-serif';
  ctx.fillText('Legacy Transition', 110, 150);
  ctx.font = '16px sans-serif';
  ctx.fillText(`Deaths: ${save.seed.deaths} | Heir: ${save.seed.heirIndex}`, 110, 180);
  ctx.fillText('World seed preserved with persistent villages and commander memory.', 110, 210);
}

function drawStick(x: number, y: number, fill: string) {
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 5;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y - 46, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 34);
  ctx.lineTo(x, y + 18);
  ctx.moveTo(x - 20, y - 8);
  ctx.lineTo(x + 20, y - 8);
  ctx.moveTo(x - 18, y + 42);
  ctx.lineTo(x, y + 18);
  ctx.lineTo(x + 18, y + 42);
  ctx.stroke();
}

function drawSpidergram(values: number[], x: number, y: number) {
  const r = 62;
  ctx.strokeStyle = '#8fb6ff';
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const ang = -Math.PI / 2 + (Math.PI * 2 * i) / 5;
    const px = x + Math.cos(ang) * r;
    const py = y + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(126,199,255,0.35)';
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const rr = (r * values[i]) / 100;
    const ang = -Math.PI / 2 + (Math.PI * 2 * i) / 5;
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawWireCube(x: number, y: number, s: number, color: string) {
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 4;
  ctx.strokeRect(x - s / 2, y - s / 2, s, s);
  ctx.strokeRect(x - s / 2 + 30, y - s / 2 - 30, s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - s / 2, y - s / 2, s, s);
  ctx.strokeRect(x - s / 2 + 30, y - s / 2 - 30, s, s);
  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x - s / 2 + dx * s, y - s / 2 + dy * s);
    ctx.lineTo(x - s / 2 + 30 + dx * s, y - s / 2 - 30 + dy * s);
    ctx.stroke();
  });
}

function drawWireTetra(x: number, y: number, s: number, color: string) {
  const a = { x, y: y - s * 0.7 };
  const b = { x: x - s * 0.6, y: y + s * 0.4 };
  const c = { x: x + s * 0.6, y: y + s * 0.4 };
  const d = { x, y: y + s * 0.9 };
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 4;
  drawEdges([a, b, c, a, d, b, d, c]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  drawEdges([a, b, c, a, d, b, d, c]);
}

function drawEdges(points: { x: number; y: number }[]) {
  for (let i = 0; i < points.length - 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(points[i].x, points[i].y);
    ctx.lineTo(points[i + 1].x, points[i + 1].y);
    ctx.stroke();
  }
}

function renderPanel() {
  panel.innerHTML = '';

  const title = document.createElement('h2');
  title.textContent = 'Placeholder Final Name';
  panel.append(title);

  const life = document.createElement('div');
  life.className = 'small';
  life.textContent = `Age ${save.legacy.age.toFixed(2)} / ${save.legacy.maxAge} • Heir ${save.seed.heirIndex} • Deaths ${save.seed.deaths}`;
  panel.append(life);

  const speedRow = document.createElement('div');
  speedRow.className = 'row';
  const speedLabel = document.createElement('span');
  speedLabel.textContent = 'Speed:';
  speedRow.append(speedLabel);
  [1, 0.33, 0.25].forEach((v) => {
    const b = document.createElement('button');
    b.textContent = `${v}x`;
    b.disabled = save.speed === v;
    b.onclick = () => {
      save.speed = v as SaveState['speed'];
      renderPanel();
    };
    speedRow.append(b);
  });
  const ff = document.createElement('button');
  ff.textContent = 'Debug +5y';
  ff.onclick = () => {
    save.legacy = tickLife(save.legacy, 5, new PRNG(save.seed.value + Math.floor(save.legacy.age)));
    if (!save.legacy.alive) phase = 'legacy';
    renderPanel();
  };
  speedRow.append(ff);
  panel.append(speedRow);

  if (phase === 'quiz') renderQuizPanel();
  if (phase === 'map') renderMapPanel();
  if (phase === 'playbook') renderPlaybookPanel();
  if (phase === 'combat') renderCombatPanel();
  if (phase === 'legacy') renderLegacyPanel();

  renderCommanderPanel();
  renderEventFeed();
}

function renderQuizPanel() {
  const block = document.createElement('div');
  block.className = 'panel';
  const h = document.createElement('h3');
  h.textContent = '8-Question Shape Quiz';
  block.append(h);

  const q = quizQuestions[answers.length];
  const qText = document.createElement('div');
  qText.textContent = q ?? 'Quiz complete';
  block.append(qText);

  const row = document.createElement('div');
  row.className = 'row';
  const yes = document.createElement('button');
  yes.textContent = 'Tetrahedron vote';
  yes.onclick = () => pushAnswer(true);
  const no = document.createElement('button');
  no.textContent = 'Cube vote';
  no.onclick = () => pushAnswer(false);
  yes.disabled = answers.length >= 8;
  no.disabled = answers.length >= 8;
  row.append(yes, no);

  const submit = document.createElement('button');
  submit.textContent = 'Resolve Quiz';
  submit.disabled = answers.length !== 8;
  submit.onclick = resolveQuizFlow;
  row.append(submit);
  block.append(row);

  const s = document.createElement('div');
  s.className = 'small';
  s.textContent = quizSummary;
  block.append(s);
  panel.append(block);
}

function pushAnswer(answer: boolean) {
  if (answers.length >= 8) return;
  answers = [...answers, answer];
  synth.click();
  renderPanel();
}

function resolveQuizFlow() {
  const result = resolveQuiz(answers, new PRNG(save.seed.value + save.seed.heirIndex));
  if (result.tieBreakRoll !== undefined) {
    let spin = 0;
    const timer = window.setInterval(() => {
      spin += 1;
      const roll = ((spin + Math.floor(Math.random() * 10)) % 10) + 1;
      quizSummary = `Tie 4-4. Fate d10 rolling... ${roll}`;
      renderPanel();
      synth.dieRoll();
      if (spin > 10) {
        clearInterval(timer);
        quizSummary = `Tie 4-4 resolved by d10=${result.tieBreakRoll}. Chosen: ${result.chosen}.`;
        phase = 'map';
        renderPanel();
      }
    }, 90);
    return;
  }
  quizSummary = `${result.chosen} selected (${result.tetrahedron}-${result.cube}).`;
  phase = 'map';
  renderPanel();
}

function renderMapPanel() {
  const block = document.createElement('div');
  block.className = 'panel';
  const h = document.createElement('h3');
  h.textContent = 'Placeholder Map';
  block.append(h);

  const z = document.createElement('div');
  z.className = 'row';
  ['realm', 'village', 'street'].forEach((zv) => {
    const b = document.createElement('button');
    b.textContent = zv;
    b.disabled = zoom === zv;
    b.onclick = () => {
      zoom = zv as typeof zoom;
      renderPanel();
    };
    z.append(b);
  });
  block.append(z);

  const villages = document.createElement('div');
  villages.className = 'list';
  save.seed.villages.forEach((v, i) => {
    const b = document.createElement('button');
    b.textContent = `${v.name}`;
    b.onclick = () => {
      selectedVillage = i;
      renderPanel();
    };
    villages.append(b);
  });
  block.append(villages);

  const toPlaybook = document.createElement('button');
  toPlaybook.textContent = 'Enter Playbook';
  toPlaybook.onclick = () => {
    phase = 'playbook';
    renderPanel();
  };
  block.append(toPlaybook);
  panel.append(block);
}

function renderCommanderPanel() {
  const block = document.createElement('div');
  block.className = 'panel';
  const h = document.createElement('h3');
  h.textContent = 'Commander Cascade';
  block.append(h);

  const pick = document.createElement('select');
  save.commanders.forEach((c, i) => {
    const option = document.createElement('option');
    option.value = String(i);
    option.textContent = `${c.id} (${c.approval})`;
    pick.append(option);
  });
  pick.value = String(selectedCommander);
  pick.onchange = () => {
    selectedCommander = Number(pick.value);
    renderPanel();
  };
  block.append(pick);

  const orderRow = document.createElement('div');
  orderRow.className = 'row';
  ['hold', 'charge', 'flank'].forEach((o) => {
    const b = document.createElement('button');
    b.textContent = o;
    b.disabled = order === o;
    b.onclick = () => {
      order = o as typeof order;
      command(order);
    };
    orderRow.append(b);
  });
  block.append(orderRow);

  const c = save.commanders[selectedCommander];
  const stats = document.createElement('div');
  stats.className = 'small';
  stats.textContent = `${c.class} • ${c.personality} • approval ${c.approval} • morale ${c.morale} • pawns ${c.pawnCount}`;
  block.append(stats);

  renderGear(block, c);
  panel.append(block);
}

function renderGear(root: HTMLElement, commander: Commander) {
  const slots = document.createElement('div');
  slots.className = 'list';
  let holdTimer: number | null = null;

  commander.gear.forEach((slot, idx) => {
    const b = document.createElement('button');
    b.textContent = `${slot.slot}: ${slot.item} ${slot.locked ? '🔒' : ''}${slot.cosmetic ? '✨' : ''}`;
    b.onpointerdown = () => {
      holdTimer = window.setTimeout(() => {
        cycleGearMeta(commander, idx);
        renderPanel();
      }, 600);
    };
    b.onpointerup = () => {
      if (holdTimer !== null) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };
    b.onclick = () => {
      if (slot.locked) return;
      slot.item = slot.item === 'None' ? 'Starter Gear' : 'None';
      renderPanel();
    };
    b.oncontextmenu = (e) => {
      e.preventDefault();
      cycleGearMeta(commander, idx);
      renderPanel();
    };
    slots.append(b);
  });
  root.append(slots);

  const packRow = document.createElement('div');
  packRow.className = 'row';
  const pack = document.createElement('span');
  pack.textContent = 'Pack: 12 items';
  const sell = document.createElement('button');
  sell.textContent = 'Auto-sell junk';
  sell.onclick = () => {
    eventFeed.unshift('💰 Auto-sold low value junk by type/value filter');
    renderPanel();
  };
  packRow.append(pack, sell);
  root.append(packRow);
}

function cycleGearMeta(commander: Commander, idx: number) {
  const slot = commander.gear[idx];
  if (!slot.locked && !slot.cosmetic) slot.locked = true;
  else if (slot.locked) {
    slot.locked = false;
    slot.cosmetic = true;
  } else slot.cosmetic = false;
}

function command(nextOrder: typeof order) {
  const win = Math.random() > 0.35;
  const current = save.commanders[selectedCommander];
  const { updated, event } = runCascade(current, nextOrder, win);
  save.commanders[selectedCommander] = updated;
  eventFeed.unshift(`${event.reasonIcon} ${event.commanderId} -> ${event.resultingAction} (${event.approvalDelta >= 0 ? '+' : ''}${event.approvalDelta})`);
  if (!event.obeysOrder) {
    eventFeed.unshift('❌ Disobedience: commander swapped to preferred action');
  }
  renderPanel();
}

function renderPlaybookPanel() {
  const block = document.createElement('div');
  block.className = 'panel';
  const h = document.createElement('h3');
  h.textContent = 'Playbook (Auto-Battler)';
  block.append(h);

  playbook.plays.forEach((p, i) => {
    const row = document.createElement('div');
    row.className = 'row';
    const pick = document.createElement('button');
    pick.textContent = i === playbook.selectedPlay ? `✓ ${p.name}` : p.name;
    pick.onclick = () => {
      playbook.selectedPlay = i;
      renderPanel();
    };
    row.append(pick);
    ['aggression', 'timing', 'spacing'].forEach((k) => {
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '0';
      input.max = '100';
      input.value = String(p[k as keyof typeof p]);
      input.oninput = () => {
        (p as unknown as Record<string, number>)[k] = Number(input.value);
      };
      row.append(input);
    });
    block.append(row);
  });

  const begin = document.createElement('button');
  begin.textContent = 'Begin Action Encounter';
  begin.onclick = () => {
    phase = 'combat';
    renderPanel();
  };
  block.append(begin);

  panel.append(block);
}

function renderCombatPanel() {
  const block = document.createElement('div');
  block.className = 'panel';
  const h = document.createElement('h3');
  h.textContent = 'Action Layer (Manual Area Combat)';
  block.append(h);

  const strike = document.createElement('button');
  strike.textContent = 'Heavy Strike';
  strike.onclick = () => {
    const prng = new PRNG(save.seed.value + Math.floor(renderT * 1000) + save.seed.deaths);
    const target = prng.nextInt(0, enemies.length - 1);
    const zone = resolveStrikeZone(prng.nextInt(1, 80));
    const damage = zone === 'vitals' ? 12 : 7;
    enemies[target] = Math.max(0, enemies[target] - damage);
    if (zone === 'vitals') {
      hitStopUntil = performance.now() + 220;
    }
    synth.hit();
    eventFeed.unshift(`⚔️ ${zone} hit on enemy ${target + 1}; knockback arc applied`);
    if (enemies.every((hp) => hp <= 0)) {
      eventFeed.unshift('🏁 Encounter won. Return to map.');
      phase = 'map';
      enemies = [30, 30, 30, 30];
    }
    renderPanel();
  };
  block.append(strike);

  const lose = document.createElement('button');
  lose.textContent = 'Simulate Defeat';
  lose.onclick = () => {
    save.legacy = { ...save.legacy, alive: false };
    phase = 'legacy';
    renderPanel();
  };
  block.append(lose);

  panel.append(block);
}

function renderLegacyPanel() {
  const block = document.createElement('div');
  block.className = 'panel';
  const h = document.createElement('h3');
  h.textContent = 'Life / Death / Legacy';
  block.append(h);
  const p = document.createElement('div');
  p.className = 'small';
  p.textContent = 'Spawn new heir at age 18 in same deterministic world seed.';
  block.append(p);

  const next = document.createElement('button');
  next.textContent = 'Spawn Heir';
  next.onclick = () => {
    save.seed = advanceHeir(save.seed);
    save.legacy = { ...save.legacy, age: 18, alive: true };
    phase = 'map';
    eventFeed.unshift('🧬 New heir entered existing world seed state');
    renderPanel();
  };
  block.append(next);
  panel.append(block);
}

function renderEventFeed() {
  const block = document.createElement('div');
  block.className = 'panel';
  const h = document.createElement('h3');
  h.textContent = 'Icon Event Feed';
  block.append(h);
  const list = document.createElement('div');
  list.className = 'list small';
  eventFeed.slice(0, 8).forEach((e) => {
    const item = document.createElement('div');
    item.textContent = e;
    list.append(item);
  });
  block.append(list);
  panel.append(block);
}
