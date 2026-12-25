import './style.css';
import { ChiptuneSynth } from './audio/synth';
import { PRNG } from './sim/prng';

type Point = { x: number; y: number };
type Village = Point & { name: string; people: number; kind: string; color: string };

const DURATION = 120;
const beats = [
  { start: 0, end: 15, title: 'THE REALM OPENS', copy: 'A world built from a single, persistent seed.' },
  { start: 15, end: 30, title: 'LIFE IN MOTION', copy: 'Roads, trade, work, and reputation emerge together.' },
  { start: 30, end: 45, title: 'EVERY PLACE REMEMBERS', copy: 'Villages hold distinct balances, relationships, and needs.' },
  { start: 45, end: 60, title: 'AN UNSEEN GIFT', copy: 'Explore the land. React naturally. Leave a mark.' },
  { start: 60, end: 75, title: 'PEACE BUILDS LEGACY', copy: 'Small choices become a settlement’s long memory.' },
  { start: 75, end: 90, title: 'CLOSER TO THE WORLD', copy: 'The same realm resolves from map to lane to doorway.' },
  { start: 90, end: 105, title: 'ONE SEED, MANY LIVES', copy: 'A world persists while people, heirs, and stories change.' },
  { start: 105, end: 120, title: 'OVERLAND MAP // FIRST SLICE', copy: 'Watch-only demo. No combat or life systems represented.' }
] as const;

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing app root');

const synth = new ChiptuneSynth();
const shell = document.createElement('main');
shell.className = 'demo-shell';
const canvas = document.createElement('canvas');
canvas.className = 'world-canvas';
canvas.width = 1920;
canvas.height = 1080;
const ctx = canvas.getContext('2d') ?? (() => {
  throw new Error('2D canvas is unavailable');
})();

const hud = document.createElement('div');
hud.className = 'hud';
hud.innerHTML = `
  <header class="brand">
    <span class="eyebrow">OVERLAND TECH DEMO</span>
    <strong>One seed. A living realm.</strong>
  </header>
  <div class="beat-copy">
    <span class="chapter"></span>
    <h1></h1>
    <p></p>
  </div>
  <aside class="seed-card">
    <span>WORLD SEED</span>
    <strong>ASH-7184</strong>
    <i>persistent · reproducible · tradable</i>
    <div class="player-stat">Reputation <b class="reputation">10</b></div>
    <div class="player-stat">Village visits <b class="visits">0</b></div>
    <div class="player-stat">Pickups <b class="pickups">0 / 3</b></div>
  </aside>
  <aside class="status-card">
    <span>PLAYABLE SCOPE</span>
    <div><b>IN</b> movement, village visits, pickups, reputation</div>
    <div><b>OUT</b> combat, creation, gear, playbooks, death systems</div>
  </aside>
  <footer class="controls">
    <button class="mode" type="button">Explore</button>
    <button class="play" type="button">Pause</button>
    <button class="sound" type="button">Sound off</button>
    <button class="fullscreen" type="button">Fullscreen</button>
    <div class="timeline"><i></i></div>
    <span class="time">0:00 / 2:00</span>
  </footer>
`;

shell.append(canvas, hud);
app.replaceChildren(shell);

const chapter = hud.querySelector<HTMLElement>('.chapter')!;
const title = hud.querySelector<HTMLElement>('h1')!;
const copy = hud.querySelector<HTMLElement>('.beat-copy p')!;
const playButton = hud.querySelector<HTMLButtonElement>('.play')!;
const soundButton = hud.querySelector<HTMLButtonElement>('.sound')!;
const fullscreenButton = hud.querySelector<HTMLButtonElement>('.fullscreen')!;
const modeButton = hud.querySelector<HTMLButtonElement>('.mode')!;
const progress = hud.querySelector<HTMLElement>('.timeline i')!;
const clock = hud.querySelector<HTMLElement>('.time')!;
const reputationText = hud.querySelector<HTMLElement>('.reputation')!;
const visitsText = hud.querySelector<HTMLElement>('.visits')!;
const pickupsText = hud.querySelector<HTMLElement>('.pickups')!;

const villages: Village[] = [
  { x: 0.22, y: 0.35, name: 'Briarwake', people: 19, kind: 'grain · pottery', color: '#efb65d' },
  { x: 0.48, y: 0.22, name: 'Orchard Fold', people: 31, kind: 'cider · cloth', color: '#df6f91' },
  { x: 0.72, y: 0.40, name: 'Grey Reed', people: 23, kind: 'timber · medicine', color: '#68c9af' },
  { x: 0.34, y: 0.70, name: 'Tallow End', people: 14, kind: 'wool · candles', color: '#a78de8' },
  { x: 0.63, y: 0.74, name: 'Millhollow', people: 27, kind: 'stone · flour', color: '#6bb6e8' }
];

const prng = new PRNG(7184);
const stars = Array.from({ length: 75 }, () => ({ x: prng.next(), y: prng.next(), phase: prng.next() * 10 }));
const people = Array.from({ length: 46 }, (_, i) => ({
  village: i % villages.length,
  angle: prng.next() * Math.PI * 2,
  radius: 36 + prng.next() * 42,
  speed: 0.08 + prng.next() * 0.12,
  color: ['#f6d39a', '#f6a5ba', '#8de0d0', '#9bbff1'][i % 4]
}));
const pickups = [
  { id: 'shrine', x: 0.40, y: 0.49, label: 'old shrine' },
  { id: 'pear', x: 0.84, y: 0.58, label: 'wild pear' },
  { id: 'waystone', x: 0.18, y: 0.59, label: 'waystone' }
];

let elapsed = 0;
let paused = false;
let soundOn = false;
let previous = performance.now();
let activeBeat = -1;
let mode: 'watch' | 'explore' = 'watch';
let hero = { x: 0.22, y: 0.35 };
let target: { x: number; y: number } | null = null;
let reputation = 10;
let villageVisits = new Set<string>();
let collectedPickups = new Set<string>();

const keys = new Set<string>();

modeButton.onclick = () => {
  mode = mode === 'watch' ? 'explore' : 'watch';
  paused = mode === 'explore';
  modeButton.textContent = mode === 'watch' ? 'Explore' : 'Watch';
  playButton.textContent = mode === 'explore' ? 'Restart watch' : 'Pause';
  if (mode === 'explore') {
    elapsed = 0;
    target = null;
    hero = { x: 0.22, y: 0.35 };
  }
};

playButton.onclick = () => {
  if (mode === 'explore') {
    mode = 'watch';
    modeButton.textContent = 'Explore';
    paused = false;
    elapsed = 0;
    playButton.textContent = 'Pause';
    return;
  }
  paused = !paused;
  playButton.textContent = paused ? 'Play' : 'Pause';
};

soundButton.onclick = () => {
  soundOn = !soundOn;
  soundButton.textContent = soundOn ? 'Sound on' : 'Sound off';
  if (soundOn) synth.start();
  else synth.stop();
};
fullscreenButton.onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void shell.requestFullscreen();
};
document.addEventListener('fullscreenchange', () => {
  fullscreenButton.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
});
window.addEventListener('keydown', (event) => {
  keys.add(event.key.toLowerCase());
  if (event.code === 'Space') {
    event.preventDefault();
    if (mode === 'watch') playButton.click();
  }
  if (event.key.toLowerCase() === 'f') fullscreenButton.click();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener('pointerdown', (event) => {
  if (mode !== 'explore') {
    modeButton.click();
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
  const zoom = 0.78;
  const focus = { x: 0.5, y: 0.52 };
  target = {
    x: ((px - canvas.width / 2) / zoom + focus.x * canvas.width) / canvas.width,
    y: ((py - canvas.height / 2) / zoom + focus.y * canvas.height) / canvas.height
  };
  target.x = Math.max(0.08, Math.min(0.92, target.x));
  target.y = Math.max(0.12, Math.min(0.86, target.y));
});

requestAnimationFrame(frame);

function frame(now: number) {
  const dt = Math.max(0, Math.min((now - previous) / 1000, 0.05));
  previous = now;
  if (!paused) elapsed = (elapsed + dt) % DURATION;
  if (mode === 'explore') updateExplore(dt);
  updateHud();
  draw(elapsed);
  requestAnimationFrame(frame);
}

function updateExplore(dt: number) {
  let dx = 0;
  let dy = 0;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;

  if (dx !== 0 || dy !== 0) {
    target = null;
    const length = Math.hypot(dx, dy) || 1;
    hero.x = Math.max(0.08, Math.min(0.92, hero.x + (dx / length) * dt * 0.14));
    hero.y = Math.max(0.12, Math.min(0.86, hero.y + (dy / length) * dt * 0.14));
  } else if (target) {
    const dxTarget = target.x - hero.x;
    const dyTarget = target.y - hero.y;
    const distance = Math.hypot(dxTarget, dyTarget);
    if (distance < 0.012) {
      target = null;
    } else {
      const step = dt * 0.16;
      hero.x += (dxTarget / distance) * Math.min(step, distance);
      hero.y += (dyTarget / distance) * Math.min(step, distance);
    }
  }

  villages.forEach((village) => {
    if (Math.hypot(hero.x - village.x, hero.y - village.y) < 0.07 && !villageVisits.has(village.name)) {
      villageVisits.add(village.name);
      reputation += 3;
      synth.click();
    }
  });
  pickups.forEach((pickup) => {
    if (!collectedPickups.has(pickup.id) && Math.hypot(hero.x - pickup.x, hero.y - pickup.y) < 0.035) {
      collectedPickups.add(pickup.id);
      reputation += 5;
      synth.dieRoll();
    }
  });

  reputationText.textContent = String(reputation);
  visitsText.textContent = String(villageVisits.size);
  pickupsText.textContent = `${collectedPickups.size} / ${pickups.length}`;
}

function updateHud() {
  if (mode === 'explore') {
    chapter.textContent = 'EXPLORE // OVERLAND';
    title.textContent = 'Choose a path.';
    copy.textContent = 'Click the map or use WASD / arrow keys. Visit villages and reach the three field pickups.';
    clock.textContent = `${villageVisits.size} villages · ${collectedPickups.size} pickups`;
    progress.style.width = `${((villageVisits.size + collectedPickups.size) / 8) * 100}%`;
    reputationText.textContent = String(reputation);
    visitsText.textContent = String(villageVisits.size);
    pickupsText.textContent = `${collectedPickups.size} / ${pickups.length}`;
    return;
  }
  const beatIndex = beats.findIndex((beat) => elapsed >= beat.start && elapsed < beat.end);
  if (beatIndex !== activeBeat) {
    activeBeat = beatIndex;
    const beat = beats[beatIndex];
    chapter.textContent = `${String(beatIndex + 1).padStart(2, '0')} / 08`;
    title.textContent = beat.title;
    copy.textContent = beat.copy;
  }
  progress.style.width = `${(elapsed / DURATION) * 100}%`;
  clock.textContent = `${formatTime(elapsed)} / 2:00`;
}

function draw(t: number) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  drawPlexus(t, w, h);

  const zoomBeat = beatAt(t);
  const zoom = mode === 'explore'
    ? 0.78
    : zoomBeat < 5
      ? 0.78
      : zoomBeat === 5
        ? 0.78 + smoothstep(75, 90, t) * 0.85
        : 1.25 + smoothstep(90, 105, t) * 0.35;
  const focus = mode === 'explore'
    ? { x: 0.5, y: 0.52 }
    : zoomBeat < 5
      ? { x: 0.5, y: 0.52 }
      : { x: 0.63 - smoothstep(75, 90, t) * 0.05, y: 0.68 };
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-focus.x * w, -focus.y * h);
  drawTerrain(t, w, h);
  drawRoads(w, h);
  villages.forEach((village, i) => drawVillage(village, i, t, w, h));
  drawPickups(t, w, h);
  drawHero(t, w, h);
  ctx.restore();

  drawScanLines(w, h);
  if (zoomBeat === 7) drawEndCard(w, h);
}

function drawPlexus(t: number, w: number, h: number) {
  const gradient = ctx.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, '#09101e');
  gradient.addColorStop(0.45, '#100c22');
  gradient.addColorStop(1, '#071c20');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  stars.forEach((star, i) => {
    const x = ((star.x * w + t * (7 + (i % 3))) % w);
    const y = ((star.y * h + Math.sin(t * 0.12 + star.phase) * 20 + t * 3) % h);
    const radius = 1 + (i % 4) * 0.7;
    ctx.fillStyle = i % 2 ? '#a855f7' : '#37d5c6';
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 0.1;
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 1;
  for (let i = 0; i < stars.length - 1; i += 3) {
    const a = stars[i];
    const b = stars[(i + 7) % stars.length];
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawTerrain(t: number, w: number, h: number) {
  const yOffset = h * 0.07;
  for (let y = -2; y < 15; y += 1) {
    for (let x = -2; x < 20; x += 1) {
      const px = x * 118 + (y % 2) * 59;
      const py = yOffset + y * 76;
      const wave = Math.sin(x * 1.7 + y * 2.4 + t * 0.08);
      ctx.fillStyle = wave > 0.5 ? '#17362e' : wave < -0.5 ? '#172c3f' : '#203129';
      ctx.globalAlpha = 0.82;
      hexagon(px, py, 68);
      ctx.fill();
      ctx.strokeStyle = '#6f8b6d33';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawRoads(w: number, h: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0a0d12';
  ctx.lineWidth = 19;
  connectVillages(w, h);
  ctx.strokeStyle = '#b99b68';
  ctx.lineWidth = 10;
  ctx.setLineDash([2, 8]);
  connectVillages(w, h);
  ctx.setLineDash([]);
}

function connectVillages(w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(villages[0].x * w, villages[0].y * h);
  ctx.quadraticCurveTo(w * 0.32, h * 0.18, villages[1].x * w, villages[1].y * h);
  ctx.lineTo(villages[2].x * w, villages[2].y * h);
  ctx.quadraticCurveTo(w * 0.72, h * 0.62, villages[4].x * w, villages[4].y * h);
  ctx.lineTo(villages[3].x * w, villages[3].y * h);
  ctx.lineTo(villages[0].x * w, villages[0].y * h);
  ctx.stroke();
}

function drawVillage(village: Village, index: number, t: number, w: number, h: number) {
  const x = village.x * w;
  const y = village.y * h;
  ctx.fillStyle = '#07080d';
  ctx.globalAlpha = 0.48;
  ctx.beginPath();
  ctx.ellipse(x, y + 18, 118, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + index;
    const hx = x + Math.cos(angle) * (45 + (i % 2) * 22);
    const hy = y + Math.sin(angle) * (24 + (i % 3) * 13);
    drawHouse(hx, hy, village.color, 20 + (i % 3) * 5);
  }
  drawTower(x, y, village.color);
  drawPeopleAtVillage(index, x, y, t);

  ctx.textAlign = 'center';
  ctx.font = '700 24px Georgia';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#080a0f';
  ctx.strokeText(village.name, x, y + 105);
  ctx.fillStyle = '#f3e5c6';
  ctx.fillText(village.name, x, y + 105);
  ctx.font = '500 13px monospace';
  ctx.fillStyle = '#d5c7aa';
  ctx.fillText(`${village.people} souls  ·  ${village.kind}`, x, y + 129);
}

function drawHouse(x: number, y: number, color: string, size: number) {
  ctx.fillStyle = '#d0b788';
  ctx.strokeStyle = '#08090d';
  ctx.lineWidth = 5;
  ctx.fillRect(x - size / 2, y - size / 3, size, size * 0.72);
  ctx.strokeRect(x - size / 2, y - size / 3, size, size * 0.72);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.65, y - size / 3);
  ctx.lineTo(x, y - size);
  ctx.lineTo(x + size * 0.65, y - size / 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTower(x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#08090d';
  ctx.lineWidth = 6;
  ctx.fillRect(x - 14, y - 62, 28, 58);
  ctx.strokeRect(x - 14, y - 62, 28, 58);
  ctx.beginPath();
  ctx.moveTo(x - 24, y - 62);
  ctx.lineTo(x, y - 91);
  ctx.lineTo(x + 24, y - 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawPeopleAtVillage(village: number, x: number, y: number, t: number) {
  people.filter((person) => person.village === village).forEach((person) => {
    const angle = person.angle + t * person.speed;
    drawPerson(x + Math.cos(angle) * person.radius, y + 28 + Math.sin(angle) * person.radius * 0.45, person.color, angle);
  });
}

function drawPerson(x: number, y: number, color: string, angle: number) {
  ctx.strokeStyle = '#05060a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle) * 5, y + 10);
  ctx.moveTo(x, y + 3);
  ctx.lineTo(x - 6, y + 2 + Math.sin(angle) * 2);
  ctx.moveTo(x, y + 3);
  ctx.lineTo(x + 6, y + 2 - Math.sin(angle) * 2);
  ctx.moveTo(x, y + 10);
  ctx.lineTo(x - 4, y + 17);
  ctx.moveTo(x, y + 10);
  ctx.lineTo(x + 4, y + 17);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - 4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawPickups(t: number, w: number, h: number) {
  pickups.forEach((pickup, i) => {
    if (collectedPickups.has(pickup.id)) return;
    const point = { x: pickup.x * w, y: pickup.y * h };
    ctx.save();
    ctx.translate(point.x, point.y + Math.sin(t * 2 + i) * 8);
    ctx.rotate(t * 0.12 + i);
    ctx.fillStyle = i === 1 ? '#8be8a0' : '#f1cf77';
    ctx.strokeStyle = '#08090d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

function drawHero(t: number, w: number, h: number) {
  if (mode === 'explore') {
    const x = hero.x * w;
    const y = hero.y * h;
    drawTetraHero(x, y - 62 + Math.sin(t * 3) * 5, t);
    return;
  }
  const route = [
    new Pointish(0.22, 0.35),
    new Pointish(0.48, 0.22),
    new Pointish(0.72, 0.40),
    new Pointish(0.63, 0.74),
    new Pointish(0.34, 0.70)
  ];
  const progress = (Math.min(t, 104) / 104) * (route.length - 1);
  const index = Math.floor(progress);
  const p = route[index];
  const q = route[Math.min(index + 1, route.length - 1)];
  const mix = progress - index;
  const x = lerp(p.x, q.x, mix) * w;
  const y = lerp(p.y, q.y, mix) * h;
  drawTetraHero(x, y - 62 + Math.sin(t * 3) * 5, t);
}

function drawTetraHero(x: number, y: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.6);
  ctx.fillStyle = '#b8f1ff';
  ctx.strokeStyle = '#05060a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(-32, 25);
  ctx.lineTo(32, 25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#6ce6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(0, 14);
  ctx.lineTo(-32, 25);
  ctx.moveTo(0, 14);
  ctx.lineTo(32, 25);
  ctx.stroke();
  ctx.restore();
}

function drawScanLines(w: number, h: number) {
  ctx.fillStyle = '#00000012';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
}

function drawEndCard(w: number, h: number) {
  const alpha = smoothstep(105, 110, elapsed);
  ctx.fillStyle = `rgba(3, 4, 8, ${alpha * 0.82})`;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(244, 235, 208, ${alpha})`;
  ctx.font = '700 72px Georgia';
  ctx.fillText('The map is the game.', w / 2, h * 0.47);
  ctx.font = '400 23px monospace';
  ctx.fillStyle = `rgba(160, 213, 205, ${alpha})`;
  ctx.fillText('OVERLAND PROTOTYPE  //  SEED ASH-7184', w / 2, h * 0.54);
}

function hexagon(x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = Math.PI / 3 * i + Math.PI / 6;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function beatAt(t: number) {
  return Math.min(7, Math.floor(t / 15));
}

function smoothstep(a: number, b: number, value: number) {
  const x = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

function lerp(a: number, b: number, amount: number) {
  return a + (b - a) * amount;
}

function formatTime(seconds: number) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

class Pointish implements Point {
  constructor(public x: number, public y: number) {}
}
