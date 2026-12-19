// Archipelago Air Mail — Ring Run
// An original static-file flight game: fly the mail plane through golden rings
// over a procedural archipelago, then land on the island runway before fuel runs out.
// Keyboard + mouse, chase and cockpit cameras, lit instruments, full HUD, synth audio.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function angNorm(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v);
}

// ---------- world: a recognisable archipelago ----------
const ISLANDS = [
  { x: 0, z: 0, r: 1500, h: 210, name: 'Home Island' },
  { x: -2600, z: 3400, r: 1900, h: 430, name: 'Volcano Isle' },
  { x: 2800, z: 5200, r: 1600, h: 300, name: 'Palm Cay' },
  { x: -900, z: 8200, r: 2200, h: 520, name: 'Twin Peaks' },
  { x: 3600, z: 10800, r: 1700, h: 260, name: 'Coral Atoll' },
  { x: -3400, z: 12400, r: 2000, h: 380, name: 'Mist Island' },
  { x: 600, z: 15200, r: 2400, h: 460, name: 'Harbour Island' },
  { x: -5200, z: 7000, r: 1500, h: 240, name: 'West Reef' },
  { x: 5600, z: 2600, r: 1400, h: 220, name: 'East Reef' },
  { x: 1200, z: -4200, r: 1800, h: 320, name: 'South Isle' },
];
const RUNWAY = { x: 600, z: 15200, heading: 0, length: 1700, width: 124, elev: 46 };
function terrainHeight(x, z) {
  let h = -26;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d < 1.6) {
      const base = Math.max(0, 1 - d * d);
      const ridge = 0.55 + 0.75 * smoothNoise(x / 620 + isl.x, z / 620 + isl.z);
      h = Math.max(h, -18 + isl.h * base * base * ridge);
    }
  }
  // flatten the harbour plateau so the runway sits on honest ground
  const rdx = Math.abs(x - RUNWAY.x), rdz = Math.abs(z - RUNWAY.z);
  if (rdx < 420 && rdz < 1150) {
    const t = clamp(Math.min((420 - rdx) / 220, (1150 - rdz) / 320), 0, 1);
    h = lerp(h, RUNWAY.elev, t * t);
  }
  // carve a clear final-approach valley south of the runway
  if (Math.abs(x - RUNWAY.x) < 560 && z > RUNWAY.z - 3400 && z < RUNWAY.z + 200) {
    const t = clamp(Math.min((560 - Math.abs(x - RUNWAY.x)) / 300, (z - (RUNWAY.z - 3400)) / 900), 0, 1);
    h = lerp(h, Math.min(h, RUNWAY.elev + 26), t * t);
  }
  // gentle sea floor undulation keeps the water from looking dead flat
  if (h < 0) h += smoothNoise(x / 900, z / 900) * 7;
  return h;
}
const RINGS = [
  { x: 0, y: 330, z: 1800 }, { x: -1400, y: 430, z: 3600 }, { x: 900, y: 380, z: 5400 },
  { x: 2600, y: 470, z: 7000 }, { x: 500, y: 560, z: 8600 }, { x: -1800, y: 500, z: 10200 },
  { x: 1400, y: 430, z: 11800 }, { x: 600, y: 330, z: 13400 },
].map(r => ({ ...r, r: 95, done: false }));
const TREES = [], HOUSES = [], CLOUDS = [], BOATS = [];
for (let i = 0; i < 900; i++) {
  const isl = ISLANDS[i % ISLANDS.length];
  const a = hash(i, 7) * TAU, d = Math.sqrt(hash(i, 13)) * isl.r * 0.82;
  const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
  const h = terrainHeight(x, z);
  if (h > 14 && h < 300) TREES.push({ x, z, h, s: 0.7 + hash(i, 29) * 0.9, palm: h < 60 });
}
for (let i = 0; i < 90; i++) {
  const isl = ISLANDS[i % ISLANDS.length];
  const a = hash(i, 41) * TAU, d = isl.r * (0.35 + hash(i, 43) * 0.4);
  const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
  const h = terrainHeight(x, z);
  if (h > 10 && h < 130) HOUSES.push({ x, z, h, rot: hash(i, 47) * TAU, c: ['#f4e3c2', '#e8b4a0', '#cfe3ee', '#f7f3e8'][i % 4] });
}
for (let i = 0; i < 70; i++) CLOUDS.push({ x: (hash(i, 53) - 0.5) * 16000, y: 750 + hash(i, 59) * 650, z: hash(i, 61) * 19000 - 3000, s: 260 + hash(i, 67) * 520 });
for (let i = 0; i < 26; i++) BOATS.push({ x: (hash(i, 71) - 0.5) * 12000, z: hash(i, 73) * 17000, rot: hash(i, 79) * TAU });

// ---------- game state ----------
const S = {
  mode: 'title', cam: 'chase', time: 0, runTime: 0, score: 0, msg: '', msgT: 0,
  x: 0, z: -600, alt: 360, heading: 0, pitch: 0, roll: 0, speed: 62, throttle: 0.72,
  fuel: 100, ring: 0, shake: 0, prop: 0, landed: false, grade: '', muted: false,
  mouseX: 0, mouseY: 0, mouseSteer: false, best: Number(localStorage.getItem('aam-best') || 0),
};
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter' || e.code === 'Space') { if (S.mode !== 'play') startRun(); }
  if (e.code === 'KeyC' && S.mode === 'play') S.cam = S.cam === 'chase' ? 'cockpit' : 'chase';
  if (e.code === 'KeyP' && S.mode === 'play') S.mode = 'pause';
  else if (e.code === 'KeyP' && S.mode === 'pause') S.mode = 'play';
  if (e.code === 'KeyM') S.muted = !S.muted;
  if (e.code === 'KeyR' && S.mode !== 'title') startRun();
});
addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('mousemove', e => {
  const r = cv.getBoundingClientRect();
  S.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
  S.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
});
cv.addEventListener('mousedown', () => { S.mouseSteer = true; if (S.mode !== 'play') startRun(); });
addEventListener('mouseup', () => { S.mouseSteer = false; });
function startRun() {
  Object.assign(S, { mode: 'play', x: 0, z: -600, alt: 360, heading: 0, pitch: 0, roll: 0, speed: 62, throttle: 0.72, fuel: 100, ring: 0, score: 0, runTime: 0, landed: false });
  RINGS.forEach(r => { r.done = false; });
  say('Follow the gold ring — deliver the mail!');
  audioStart();
}
function say(t) { S.msg = t; S.msgT = 3.2; }

// ---------- synth audio (no files, no network) ----------
let AC = null, engOsc = null, engGain = null, windGain = null;
function audioStart() {
  if (AC || SHOT) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engOsc = AC.createOscillator(); engOsc.type = 'sawtooth';
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    engGain = AC.createGain(); engGain.gain.value = 0.0;
    engOsc.connect(filt).connect(engGain).connect(AC.destination); engOsc.start();
    const buf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900;
    windGain = AC.createGain(); windGain.gain.value = 0;
    src.connect(bp).connect(windGain).connect(AC.destination); src.start();
  } catch (e) { AC = null; }
}
function chime(freq, dur = 0.35, vol = 0.16) {
  if (!AC || S.muted) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
}
function audioTick() {
  if (!AC) return;
  const on = S.mode === 'play' && !S.muted;
  engOsc.frequency.value = 55 + S.throttle * 95 + S.speed * 0.25;
  engGain.gain.value = on ? 0.035 + S.throttle * 0.05 : 0;
  windGain.gain.value = on ? clamp((S.speed - 40) / 900, 0, 0.06) : 0;
}

// ---------- simulation ----------
function objective() {
  if (S.ring < RINGS.length) { const r = RINGS[S.ring]; return { x: r.x, y: r.y, z: r.z, label: `RING ${S.ring + 1}/${RINGS.length}` }; }
  return { x: RUNWAY.x, y: RUNWAY.elev + 30, z: RUNWAY.z - 500, label: 'LAND ON RUNWAY 36' };
}
function update(dt) {
  S.time += dt; S.prop += dt * (6 + S.throttle * 46);
  if (S.msgT > 0) S.msgT -= dt;
  if (S.mode !== 'play') return;
  S.runTime += dt;
  const pitchIn = (keys.KeyW || keys.ArrowUp ? -1 : 0) + (keys.KeyS || keys.ArrowDown ? 1 : 0) + (S.mouseSteer ? S.mouseY * 0.9 : 0);
  const rollIn = (keys.KeyA || keys.ArrowLeft ? -1 : 0) + (keys.KeyD || keys.ArrowRight ? 1 : 0) + (S.mouseSteer ? S.mouseX * 1.1 : 0);
  if (keys.ShiftLeft || keys.ShiftRight || keys.Equal) S.throttle = clamp(S.throttle + dt * 0.45, 0, 1);
  if (keys.ControlLeft || keys.ControlRight || keys.Minus) S.throttle = clamp(S.throttle - dt * 0.45, 0, 1);
  S.roll = lerp(S.roll, clamp(rollIn, -1, 1) * 0.95, 1 - Math.exp(-dt * 3.2));
  S.pitch = lerp(S.pitch, clamp(pitchIn, -1, 1) * 0.42, 1 - Math.exp(-dt * 2.6));
  S.heading = angNorm(S.heading + Math.sin(S.roll) * dt * 0.62 * clamp(S.speed / 60, 0.4, 1.3));
  const targetSpeed = 26 + S.throttle * 92 - Math.sin(S.pitch) * 46 - (keys.KeyB ? 26 : 0);
  S.speed = lerp(S.speed, clamp(targetSpeed, 14, 138), 1 - Math.exp(-dt * 0.55));
  const stall = S.speed < 34;
  const climb = Math.sin(S.pitch) * S.speed * 0.92 - (stall ? 13 : 0) - Math.abs(Math.sin(S.roll)) * 2.2;
  S.alt += climb * dt;
  S.x += Math.sin(S.heading) * S.speed * dt;
  S.z += Math.cos(S.heading) * S.speed * dt;
  S.fuel = Math.max(0, S.fuel - dt * (0.24 + S.throttle * 0.5));
  if (S.fuel <= 0) { S.throttle = 0; if (S.runTime % 4 < dt) say('Out of fuel — glide her in!'); }
  S.shake = stall ? 2.4 : Math.max(0, S.shake - dt * 6);
  // rings
  if (S.ring < RINGS.length) {
    const r = RINGS[S.ring];
    const d = Math.hypot(S.x - r.x, S.alt - r.y, S.z - r.z);
    if (d < r.r) {
      r.done = true; S.ring++;
      const centreBonus = Math.round(clamp(160 - d * 1.6, 20, 160));
      S.score += 400 + centreBonus;
      chime(880); setTimeout(() => chime(1318), 110);
      say(S.ring < RINGS.length ? `Ring cleared! +${400 + centreBonus}` : 'All mail delivered — now land at Harbour Island!');
    }
  }
  // ground / landing
  const ground = Math.max(terrainHeight(S.x, S.z), 0);
  const onStrip = Math.abs(S.x - RUNWAY.x) < RUNWAY.width / 2 && Math.abs(S.z - RUNWAY.z) < RUNWAY.length / 2;
  if (S.alt <= ground + 7) {
    const gentle = climb > -11 && Math.abs(S.roll) < 0.34;
    if (onStrip && gentle && S.speed < 96 && Math.abs(angNorm(S.heading)) < 0.5) return finish(true);
    if (gentle && S.speed < 44 && ground > 2) return finish(false, 'You put her down in a field — the mail is safe, barely.');
    return finish(false, ground <= 1 ? 'Splash! The mail went for a swim.' : 'You clipped the island. The mail is confetti now.');
  }
  if (S.alt > 2400) { S.alt = 2400; say('That is quite high enough, captain.'); }
  audioTick();
}
function finish(landed, note) {
  S.mode = 'end'; S.landed = landed;
  if (landed) {
    const timeBonus = Math.max(0, Math.round(2600 - S.runTime * 9));
    const fuelBonus = Math.round(S.fuel * 9);
    S.score += 1500 + timeBonus + fuelBonus;
    S.grade = S.score > 7600 ? 'S — Sky Postmaster' : S.score > 6400 ? 'A — Island Ace' : S.score > 5200 ? 'B — Reliable Courier' : 'C — Delivered, Eventually';
    S.endNote = `Textbook landing on runway 36. Time bonus ${timeBonus}, fuel bonus ${fuelBonus}.`;
    chime(659); setTimeout(() => chime(880), 140); setTimeout(() => chime(1174), 300);
  } else { S.grade = '— Route Incomplete'; S.endNote = note; chime(196, 0.7, 0.2); }
  if (S.score > S.best) { S.best = S.score; localStorage.setItem('aam-best', String(S.best)); }
}

// ---------- projection ----------
const F = 640; // focal length in px
function project(x, y, z) {
  const dx = x - S.x, dz = z - S.z;
  const sin = Math.sin(S.heading), cos = Math.cos(S.heading);
  const rx = dx * cos - dz * sin;
  const rz = dx * sin + dz * cos;
  if (rz < 12) return null;
  const horizon = H * 0.46 + Math.sin(S.pitch) * 330;
  const sx = W / 2 + (rx / rz) * F + Math.sin(S.roll) * (y - S.alt) / rz * 60;
  const sy = horizon - ((y - S.alt) / rz) * F + Math.sin(S.roll) * (rx / rz) * 120;
  return { x: sx, y: sy, z: rz, s: F / rz };
}
function poly(pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function groundColor(h, shade, x, z) {
  let c;
  if (h < 1.5) c = [22, 110, 150];
  else if (h < 9) c = [238, 214, 160];
  else if (h < 90) c = [86, 168, 92];
  else if (h < 190) c = [52, 132, 74];
  else if (h < 320) c = [96, 116, 84];
  else if (h < 450) c = [128, 122, 116];
  else c = [238, 242, 245];
  const n = 0.92 + hash(Math.round(x / 130), Math.round(z / 130)) * 0.16;
  const m = shade * n;
  return `rgb(${Math.round(c[0] * m)},${Math.round(c[1] * m)},${Math.round(c[2] * m)})`;
}
function drawSky() {
  const horizon = H * 0.46 + Math.sin(S.pitch) * 330;
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 60));
  g.addColorStop(0, '#2b6cb8'); g.addColorStop(0.55, '#7db9e8'); g.addColorStop(1, '#dceffb');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#2a7ca8'); sea.addColorStop(1, '#14506e');
  ctx.fillStyle = sea; ctx.fillRect(0, Math.max(horizon, 0), W, H);
  // sun with a warm halo, upper right of the nose
  const sunX = W * 0.78 - Math.sin(S.heading) * 260, sunY = 96 + Math.sin(S.pitch) * 200;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,244,190,0.95)'); halo.addColorStop(0.18, 'rgba(255,226,140,0.55)'); halo.addColorStop(1, 'rgba(255,226,140,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff6cf'; ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, TAU); ctx.fill();
  // distant island silhouettes on the horizon line
  ctx.fillStyle = 'rgba(70,110,140,0.35)';
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 317 - S.heading * 420) % 1500 + 1500) % 1500 - 110;
    ctx.beginPath(); ctx.moveTo(bx, horizon + 4);
    ctx.quadraticCurveTo(bx + 90, horizon - 26 - hash(i, 3) * 30, bx + 210, horizon + 4); ctx.fill();
  }
}
function drawTerrain() {
  const rows = [];
  for (let i = 0; i <= 40; i++) rows.push(34 * Math.pow(1.185, i));
  const cols = [];
  for (let i = -22; i <= 22; i++) cols.push(i);
  const sinH = Math.sin(S.heading), cosH = Math.cos(S.heading);
  const grid = rows.map(dist => cols.map(c => {
    const lat = c * dist * 0.068;
    const wx = S.x + sinH * dist + cosH * lat;
    const wz = S.z + cosH * dist - sinH * lat;
    const h = terrainHeight(wx, wz);
    return { wx, wz, h, p: project(wx, Math.max(h, 0), wz) };
  }));
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const hAvg = (a.h + b.h + d.h + e.h) / 4;
      const slope = clamp(1 - (e.h - a.h) / 260, 0.72, 1.18);
      const fog = clamp(1 - rows[r] / 15000, 0.35, 1);
      poly([a.p, b.p, d.p, e.p], groundColor(hAvg, slope * (0.55 + fog * 0.45), a.wx, a.wz));
      if (hAvg < 1.5 && r < 9 && hash(Math.round(a.wx / 240), Math.round(a.wz / 240)) > 0.72) {
        ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.stroke();
      }
    }
  }
}

function drawRunway() {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2, y = RUNWAY.elev + 1.5;
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([dx, dz]) => project(RUNWAY.x + dx, y, RUNWAY.z + dz));
  if (corners.some(c => !c)) return;
  poly(corners, '#3c4148');
  // threshold stripes + centreline dashes
  for (let i = -3; i <= 3; i++) {
    const a = project(RUNWAY.x + i * 11 - 3.4, y, RUNWAY.z - hl + 26), b = project(RUNWAY.x + i * 11 + 3.4, y, RUNWAY.z - hl + 26);
    const c = project(RUNWAY.x + i * 11 + 3.4, y, RUNWAY.z - hl + 120), d = project(RUNWAY.x + i * 11 - 3.4, y, RUNWAY.z - hl + 120);
    if (a && b && c && d) poly([a, b, c, d], '#f5f7f8');
  }
  for (let z = -hl + 190; z < hl - 80; z += 150) {
    const a = project(RUNWAY.x - 3, y, RUNWAY.z + z), b = project(RUNWAY.x + 3, y, RUNWAY.z + z);
    const c = project(RUNWAY.x + 3, y, RUNWAY.z + z + 78), d = project(RUNWAY.x - 3, y, RUNWAY.z + z + 78);
    if (a && b && c && d) poly([a, b, c, d], '#f5f7f8');
  }
  // edge lights, lit amber, and green threshold bar
  for (let z = -hl; z <= hl; z += 125) for (const side of [-1, 1]) {
    const p = project(RUNWAY.x + side * (hw + 7), y + 3, RUNWAY.z + z);
    if (p && p.z < 9000) { ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3.2 * p.s, 1, 5), 0, TAU); ctx.fill(); }
  }
  const t1 = project(RUNWAY.x - hw, y + 2, RUNWAY.z - hl), t2 = project(RUNWAY.x + hw, y + 2, RUNWAY.z - hl);
  if (t1 && t2) { ctx.strokeStyle = '#3dff8a'; ctx.lineWidth = clamp(5 * t1.s, 1, 7); ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.stroke(); }
  // little control tower + hangar beside the strip
  drawBuilding(RUNWAY.x + 210, RUNWAY.z - 300, 26, 74, '#eef2f4', '#2b6cb8');
  drawBuilding(RUNWAY.x - 240, RUNWAY.z + 120, 90, 34, '#c8553d', '#7d2e20');
}
function drawBuilding(x, z, wdt, hgt, wall, roof) {
  const g = Math.max(terrainHeight(x, z), RUNWAY.elev);
  const bl = project(x - wdt / 2, g, z), br = project(x + wdt / 2, g, z);
  const tl = project(x - wdt / 2, g + hgt, z), tr = project(x + wdt / 2, g + hgt, z);
  if (!bl || !br || !tl || !tr || bl.z > 9000) return;
  poly([bl, br, tr, tl], wall);
  const peak = project(x, g + hgt + wdt * 0.32, z);
  if (peak) poly([tl, tr, peak], roof);
  ctx.fillStyle = 'rgba(255,214,110,0.95)';
  const rowsN = Math.max(1, Math.floor(hgt / 22));
  for (let r = 0; r < rowsN; r++) for (let c = 0; c < 3; c++) {
    const wx = lerp(bl.x, br.x, 0.22 + c * 0.28), wy = lerp(bl.y, tl.y, 0.25 + r * 0.3);
    const s = clamp(4.5 * bl.s, 1, 7); ctx.fillRect(wx - s / 2, wy - s / 2, s, s * 1.25);
  }
}
function drawScatter() {
  const items = [];
  for (const t of TREES) { const p = project(t.x, t.h, t.z); if (p && p.z < 5200) items.push({ p, t, kind: 'tree' }); }
  for (const hs of HOUSES) { const p = project(hs.x, hs.h, hs.z); if (p && p.z < 6200) items.push({ p, t: hs, kind: 'house' }); }
  for (const b of BOATS) { const p = project(b.x, 0, b.z); if (p && p.z < 8000) items.push({ p, t: b, kind: 'boat' }); }
  items.sort((a, b) => b.p.z - a.p.z);
  for (const { p, t, kind } of items) {
    if (kind === 'tree') {
      const hgt = 34 * t.s * p.s, wdt = 17 * t.s * p.s;
      if (hgt < 2) continue;
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = clamp(3 * p.s, 1, 5);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (t.palm ? wdt * 0.24 : 0), p.y - hgt * 0.62); ctx.stroke();
      if (t.palm) {
        ctx.strokeStyle = '#2e9e5b'; ctx.lineWidth = clamp(2.6 * p.s, 1, 4);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + 0.4;
          ctx.beginPath(); ctx.moveTo(p.x + wdt * 0.24, p.y - hgt * 0.62);
          ctx.quadraticCurveTo(p.x + wdt * 0.24 + Math.cos(a) * wdt * 0.8, p.y - hgt * 0.62 - Math.abs(Math.sin(a)) * hgt * 0.3,
            p.x + wdt * 0.24 + Math.cos(a) * wdt * 1.25, p.y - hgt * 0.34); ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#1f7a45';
        ctx.beginPath(); ctx.moveTo(p.x, p.y - hgt); ctx.lineTo(p.x - wdt * 0.62, p.y - hgt * 0.28); ctx.lineTo(p.x + wdt * 0.62, p.y - hgt * 0.28); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2e9e5b';
        ctx.beginPath(); ctx.moveTo(p.x, p.y - hgt * 0.86); ctx.lineTo(p.x - wdt * 0.45, p.y - hgt * 0.4); ctx.lineTo(p.x + wdt * 0.45, p.y - hgt * 0.4); ctx.closePath(); ctx.fill();
      }
    } else if (kind === 'house') {
      const wdt = 46 * p.s, hgt = 30 * p.s; if (wdt < 2) continue;
      ctx.fillStyle = t.c; ctx.fillRect(p.x - wdt / 2, p.y - hgt, wdt, hgt);
      ctx.fillStyle = '#a34a32';
      ctx.beginPath(); ctx.moveTo(p.x - wdt * 0.62, p.y - hgt); ctx.lineTo(p.x, p.y - hgt * 1.55); ctx.lineTo(p.x + wdt * 0.62, p.y - hgt); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,110,0.95)';
      ctx.fillRect(p.x - wdt * 0.3, p.y - hgt * 0.66, wdt * 0.18, hgt * 0.24);
      ctx.fillRect(p.x + wdt * 0.14, p.y - hgt * 0.66, wdt * 0.18, hgt * 0.24);
    } else {
      const wdt = 60 * p.s; if (wdt < 3) continue;
      ctx.fillStyle = '#f7f3e8';
      ctx.beginPath(); ctx.moveTo(p.x - wdt / 2, p.y); ctx.lineTo(p.x + wdt / 2, p.y); ctx.lineTo(p.x + wdt * 0.32, p.y + wdt * 0.16); ctx.lineTo(p.x - wdt * 0.32, p.y + wdt * 0.16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - wdt * 0.85); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + wdt * 0.42, p.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(p.x - wdt * 0.8, p.y + wdt * 0.24); ctx.lineTo(p.x + wdt * 0.8, p.y + wdt * 0.24); ctx.stroke();
    }
  }
}
function drawClouds() {
  const list = CLOUDS.map(c => ({ c, p: project(c.x, c.y, c.z) })).filter(o => o.p && o.p.z < 16000).sort((a, b) => b.p.z - a.p.z);
  for (const { c, p } of list) {
    const wdt = c.s * p.s, hgt = wdt * 0.30;
    if (wdt < 14) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (const [ox, oy, r] of [[-0.32, 0.08, 0.34], [0, -0.1, 0.46], [0.34, 0.06, 0.36], [0.05, 0.14, 0.4]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * wdt, p.y + oy * hgt, r * wdt, r * hgt * 1.5, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,214,235,0.55)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + hgt * 0.34, wdt * 0.46, hgt * 0.34, 0, 0, TAU); ctx.fill();
  }
}
function drawRings() {
  const list = RINGS.map((r, i) => ({ r, i, p: project(r.x, r.y, r.z) })).filter(o => o.p).sort((a, b) => b.p.z - a.p.z);
  for (const { r, i, p } of list) {
    if (r.done) continue;
    const rad = r.r * p.s;
    if (rad < 3) continue;
    const isNext = i === S.ring;
    const pulse = isNext ? 1 + Math.sin(S.time * 4.2) * 0.045 : 1;
    ctx.save();
    ctx.shadowColor = isNext ? 'rgba(255,190,40,0.95)' : 'rgba(40,220,210,0.8)';
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.strokeStyle = isNext ? '#ffc93c' : 'rgba(64,224,208,0.85)';
    ctx.lineWidth = clamp(rad * 0.075, 2, 15);
    ctx.beginPath(); ctx.arc(p.x, p.y, rad * pulse, 0, TAU); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = clamp(rad * 0.028, 1, 5);
    ctx.beginPath(); ctx.arc(p.x, p.y, rad * pulse, 0, TAU); ctx.stroke();
    // chevrons pointing through the ring
    if (isNext && rad > 26) {
      ctx.fillStyle = '#fff3c4';
      for (const sgn of [-1, 1]) {
        const cx = p.x + sgn * rad * 0.52, cy = p.y + Math.sin(S.time * 4.2) * 4;
        ctx.beginPath(); ctx.moveTo(cx - 9, cy - 13); ctx.lineTo(cx + 9, cy); ctx.lineTo(cx - 9, cy + 13); ctx.lineTo(cx - 2, cy); ctx.closePath(); ctx.fill();
      }
      ctx.font = `bold ${clamp(rad * 0.34, 13, 34)}px Verdana`;
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff8dc';
      ctx.fillText(String(i + 1), p.x, p.y - rad - 14);
    }
    ctx.restore();
  }
}
function drawShadow() {
  const g = Math.max(terrainHeight(S.x, S.z), 0);
  const p = project(S.x, g + 1, S.z);
  if (!p) return;
  const hgt = S.alt - g;
  const rad = clamp(9000 / (hgt + 90), 12, 95);
  ctx.fillStyle = `rgba(8,30,40,${clamp(0.42 - hgt / 2600, 0.05, 0.4)})`;
  ctx.beginPath(); ctx.ellipse(W / 2, p.y, rad * 1.7, rad * 0.42, 0, 0, TAU); ctx.fill();
}

// ---------- the mail plane, chase view ----------
function drawPlane() {
  const cx = W / 2, cy = H * 0.63 + Math.sin(S.time * 2.1) * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(S.roll * 0.82); ctx.scale(0.9, 0.9);
  const bob = Math.sin(S.pitch) * 26;
  ctx.translate(0, bob);
  // exhaust puffs
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 4; i++) {
    const t = (S.time * 2.4 + i * 0.25) % 1;
    ctx.beginPath(); ctx.arc(-26 - t * 30, 34 + t * 44, 4 + t * 11, 0, TAU); ctx.fill();
  }
  // main wing with red tips and mail-roundel stripes
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, '#c93b2e'); wingGrad.addColorStop(0.16, '#f2e7cf'); wingGrad.addColorStop(0.5, '#fbf4df');
  wingGrad.addColorStop(0.84, '#f2e7cf'); wingGrad.addColorStop(1, '#c93b2e');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-338, 18); ctx.quadraticCurveTo(-170, -16, -42, -8); ctx.lineTo(42, -8);
  ctx.quadraticCurveTo(170, -16, 338, 18); ctx.quadraticCurveTo(338, 40, 300, 42);
  ctx.quadraticCurveTo(150, 26, 44, 30); ctx.lineTo(-44, 30); ctx.quadraticCurveTo(-150, 26, -300, 42);
  ctx.quadraticCurveTo(-338, 40, -338, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  // ailerons deflect with roll input
  ctx.fillStyle = '#d94f3d';
  const ail = Math.sin(S.roll) * 16;
  ctx.beginPath(); ctx.moveTo(-300, 42); ctx.lineTo(-190, 30); ctx.lineTo(-190, 42 + ail); ctx.lineTo(-300, 56 + ail); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(300, 42); ctx.lineTo(190, 30); ctx.lineTo(190, 42 - ail); ctx.lineTo(300, 56 - ail); ctx.closePath(); ctx.fill();
  // tailplane + fin with post horn badge
  ctx.fillStyle = '#f2e7cf';
  ctx.beginPath(); ctx.moveTo(-118, 96); ctx.quadraticCurveTo(0, 78, 118, 96); ctx.quadraticCurveTo(118, 112, 92, 112);
  ctx.quadraticCurveTo(0, 100, -92, 112); ctx.quadraticCurveTo(-118, 112, -118, 96); ctx.fill();
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath(); ctx.moveTo(-13, 104); ctx.quadraticCurveTo(-16, 18, 0, -2); ctx.quadraticCurveTo(18, 20, 14, 104); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, 52, 12, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a5a12'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center'; ctx.fillText('✉', 0, 58);
  // fuselage, cream over teal, with a gold cheatline
  const fus = ctx.createLinearGradient(-52, 0, 52, 0);
  fus.addColorStop(0, '#b9a888'); fus.addColorStop(0.32, '#fbf4df'); fus.addColorStop(0.55, '#fffaf0'); fus.addColorStop(1, '#a8946f');
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(-30, 118); ctx.quadraticCurveTo(-54, 40, -46, -34); ctx.quadraticCurveTo(-40, -104, 0, -122);
  ctx.quadraticCurveTo(40, -104, 46, -34); ctx.quadraticCurveTo(54, 40, 30, 118);
  ctx.quadraticCurveTo(0, 132, -30, 118); ctx.fill();
  ctx.fillStyle = '#177e89';
  ctx.beginPath(); ctx.moveTo(-47, 6); ctx.quadraticCurveTo(0, 22, 47, 6); ctx.lineTo(50, 44); ctx.quadraticCurveTo(0, 60, -50, 44); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffc93c'; ctx.fillRect(-48, -2, 96, 5);
  // canopy with the pilot's helmet and a sun glint
  const can = ctx.createLinearGradient(-34, -110, 34, -30);
  can.addColorStop(0, '#bfe6f7'); can.addColorStop(0.5, '#4d94c4'); can.addColorStop(1, '#1d4e6e');
  ctx.fillStyle = can;
  ctx.beginPath(); ctx.ellipse(0, -66, 33, 46, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#f2e7cf'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#e8b07d'; ctx.beginPath(); ctx.arc(0, -58, 14, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.arc(0, -66, 14.5, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-13, -88, 7, 17, -0.5, 0, TAU); ctx.fill();
  // nose, spinner and blurred propeller arc ahead of the canopy
  ctx.fillStyle = '#c93b2e'; ctx.beginPath(); ctx.ellipse(0, -124, 25, 17, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(0, -132);
  ctx.strokeStyle = 'rgba(40,36,32,0.30)'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, TAU); ctx.stroke();
  ctx.rotate(S.prop);
  ctx.fillStyle = 'rgba(52,44,38,0.88)';
  for (const a of [0, Math.PI]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, -58, 11, 58, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffc93c'; ctx.beginPath(); ctx.ellipse(0, -106, 10, 12, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#8a2f24'; ctx.beginPath(); ctx.arc(0, -132, 13, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, -132, 5.5, 0, TAU); ctx.fill();
  // landing gear legs and spats
  ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-34, 52); ctx.lineTo(-72, 108); ctx.moveTo(34, 52); ctx.lineTo(72, 108); ctx.stroke();
  ctx.fillStyle = '#177e89';
  ctx.beginPath(); ctx.ellipse(-76, 112, 15, 24, 0.25, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(76, 112, 15, 24, -0.25, 0, TAU); ctx.fill();
  // navigation lights: red left, green right, white tail strobe
  const blink = Math.sin(S.time * 5.2) > 0.55;
  ctx.fillStyle = '#ff4040'; ctx.shadowColor = '#ff4040'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(-336, 28, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#38ff7a'; ctx.shadowColor = '#38ff7a';
  ctx.beginPath(); ctx.arc(336, 28, 6, 0, TAU); ctx.fill();
  if (blink) { ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#fff'; ctx.beginPath(); ctx.arc(0, 126, 5, 0, TAU); ctx.fill(); }
  ctx.shadowBlur = 0;
  ctx.restore();
}

// ---------- cockpit view with lit instruments ----------
function gauge(x, y, r, label, frac, colour, text) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#10151c'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#5a6a78'; ctx.lineWidth = 3; ctx.stroke();
  ctx.shadowColor = colour; ctx.shadowBlur = 9;
  ctx.strokeStyle = colour; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, r - 7, Math.PI * 0.75, Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5); ctx.stroke();
  ctx.shadowBlur = 0;
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#f5f7f8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r - 13), Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#cfe3ee'; ctx.font = 'bold 11px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(label, 0, r * 0.52);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px Verdana';
  ctx.fillText(text, 0, r * 0.52 + 17);
  ctx.restore();
}
function drawCockpit() {
  // nose and cowling ahead
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath(); ctx.moveTo(W / 2 - 150, H); ctx.quadraticCurveTo(W / 2 - 95, H * 0.60, W / 2, H * 0.585);
  ctx.quadraticCurveTo(W / 2 + 95, H * 0.60, W / 2 + 150, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffc93c'; ctx.fillRect(W / 2 - 4, H * 0.60, 8, H * 0.2);
  ctx.save(); ctx.translate(W / 2, H * 0.575); ctx.rotate(S.prop);
  ctx.fillStyle = 'rgba(52,44,38,0.55)';
  ctx.beginPath(); ctx.ellipse(0, -120, 13, 120, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 120, 13, 120, 0, 0, TAU); ctx.fill();
  ctx.restore();
  // glareshield and panel
  const panelY = H - 196;
  ctx.fillStyle = '#1b232e';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, panelY + 42);
  ctx.quadraticCurveTo(W / 2, panelY - 34, W, panelY + 42); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3d4c5c'; ctx.lineWidth = 3; ctx.stroke();
  // attitude indicator
  const ax = W / 2, ay = panelY + 88;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, 62, 0, TAU); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-S.roll);
  ctx.fillStyle = '#3d8fd1'; ctx.fillRect(-90, -90 + Math.sin(S.pitch) * 90, 180, 90);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-90, Math.sin(S.pitch) * 90, 180, 90);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  for (const off of [-30, -15, 15, 30]) {
    ctx.beginPath(); ctx.moveTo(-22, Math.sin(S.pitch) * 90 + off); ctx.lineTo(22, Math.sin(S.pitch) * 90 + off); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#5a6a78'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ax, ay, 62, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(ax - 46, ay); ctx.lineTo(ax - 14, ay); ctx.lineTo(ax, ay + 9); ctx.lineTo(ax + 14, ay); ctx.lineTo(ax + 46, ay); ctx.stroke();
  ctx.fillStyle = '#cfe3ee'; ctx.font = 'bold 11px Verdana'; ctx.textAlign = 'center'; ctx.fillText('ATTITUDE', ax, ay + 82);
  const hdg = ((S.heading * 180 / Math.PI) % 360 + 360) % 360;
  gauge(ax - 196, ay, 56, 'SPEED kt', S.speed / 140, '#38e0d0', String(Math.round(S.speed * 1.94)));
  gauge(ax + 196, ay, 56, 'ALT ft', (S.alt % 1000) / 1000, '#ffc93c', String(Math.round(S.alt * 3.28)));
  gauge(ax - 372, ay + 6, 48, 'RPM x100', S.throttle, '#7dff8a', String(Math.round(6 + S.throttle * 19)));
  gauge(ax + 372, ay + 6, 48, 'FUEL %', S.fuel / 100, S.fuel < 22 ? '#ff5a4d' : '#ffb04d', String(Math.round(S.fuel)));
  gauge(ax - 512, ay + 14, 40, 'HDG', hdg / 360, '#c9a7ff', String(Math.round(hdg)).padStart(3, '0') + '°');
  gauge(ax + 512, ay + 14, 40, 'VS', clamp(0.5 + Math.sin(S.pitch) * 0.8, 0, 1), '#8fd0ff', (Math.sin(S.pitch) >= 0 ? '+' : '') + Math.round(Math.sin(S.pitch) * S.speed * 19));
  // warning lamps, lit
  const lamps = [['STALL', S.speed < 34, '#ff5a4d'], ['GEAR', true, '#38ff7a'], ['MAIL', S.ring < RINGS.length, '#ffc93c'], ['FUEL', S.fuel < 22, '#ff5a4d']];
  lamps.forEach(([label, on, colour], i) => {
    const lx = W / 2 - 165 + i * 110, ly = panelY + 26;
    ctx.fillStyle = on ? colour : '#26313d';
    if (on) { ctx.shadowColor = colour; ctx.shadowBlur = 14; }
    ctx.beginPath(); ctx.roundRect(lx - 42, ly - 13, 84, 26, 6); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = on ? '#14202c' : '#5a6a78'; ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(label, lx, ly + 4);
  });
  // yoke that moves with the controls
  ctx.save(); ctx.translate(W / 2, H - 34); ctx.rotate(S.roll * 0.55); ctx.translate(0, Math.sin(S.pitch) * 22);
  ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-118, -34); ctx.quadraticCurveTo(0, 14, 118, -34); ctx.stroke();
  ctx.strokeStyle = '#2c3947'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-118, -34); ctx.quadraticCurveTo(0, 14, 118, -34); ctx.stroke();
  ctx.fillStyle = '#c93b2e'; ctx.beginPath(); ctx.arc(0, -4, 17, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center'; ctx.fillText('✉', 0, 2);
  ctx.restore();
  // windshield frame
  ctx.strokeStyle = 'rgba(20,28,38,0.92)'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(8, H); ctx.quadraticCurveTo(60, H * 0.34, 240, 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 8, H); ctx.quadraticCurveTo(W - 60, H * 0.34, W - 240, 6); ctx.stroke();
  ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(220, 4); ctx.quadraticCurveTo(W / 2, 44, W - 220, 4); ctx.stroke();
}

// ---------- HUD ----------
function tape(x, y, wdt, hgt, value, step, fmt, label, colour) {
  ctx.fillStyle = 'rgba(8,22,36,0.62)';
  ctx.beginPath(); ctx.roundRect(x, y, wdt, hgt, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,240,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, wdt, hgt, 10); ctx.clip();
  ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'center';
  const mid = y + hgt / 2, pxPer = hgt / (step * 4);
  const base = Math.floor(value / step) * step;
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    const yy = mid - (v - value) * pxPer;
    if (yy < y + 8 || yy > y + hgt - 8) continue;
    ctx.fillStyle = 'rgba(220,240,255,0.85)';
    ctx.fillText(fmt(v), x + wdt / 2, yy + 5);
    ctx.fillRect(x + 6, yy - 1, 10, 2); ctx.fillRect(x + wdt - 16, yy - 1, 10, 2);
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 4, mid - 17, wdt - 8, 34, 7); ctx.fill();
  ctx.fillStyle = '#0a1a28'; ctx.font = 'bold 19px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(fmt(Math.round(value)), x + wdt / 2, mid + 7);
  ctx.fillStyle = '#cfe3ee'; ctx.font = 'bold 11px Verdana';
  ctx.fillText(label, x + wdt / 2, y - 8);
}
function drawHUD() {
  const hdg = ((S.heading * 180 / Math.PI) % 360 + 360) % 360;
  // compass tape across the top
  ctx.fillStyle = 'rgba(8,22,36,0.62)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 270, 16, 540, 46, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,240,0.5)'; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(W / 2 - 270, 16, 540, 46, 10); ctx.clip();
  ctx.font = 'bold 16px Verdana'; ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const v = ((Math.round((hdg + d) / 5) * 5) % 360 + 360) % 360;
    const xx = W / 2 + (v - hdg > 180 ? v - hdg - 360 : v - hdg < -180 ? v - hdg + 360 : v - hdg) * 3.6;
    if (xx < W / 2 - 262 || xx > W / 2 + 262) continue;
    ctx.fillStyle = names[v] ? '#ffd76a' : 'rgba(220,240,255,0.8)';
    if (v % 30 === 0) ctx.fillText(names[v] || String(v / 10), xx, 45);
    else ctx.fillRect(xx - 1, 24, 2, 9);
  }
  ctx.restore();
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, 66); ctx.lineTo(W / 2 + 9, 66); ctx.lineTo(W / 2, 54); ctx.closePath(); ctx.fill();
  ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('HDG ' + String(Math.round(hdg)).padStart(3, '0') + '°', W / 2, 86);
  // speed and altitude tapes
  tape(26, 190, 104, 300, S.speed * 1.94, 20, v => String(v), 'SPEED kt', '#38e0d0');
  tape(W - 130, 190, 104, 300, S.alt * 3.28, 200, v => String(v), 'ALTITUDE ft', '#ffc93c');
  // centre reticle + flight-path marker
  ctx.strokeStyle = 'rgba(120,255,170,0.95)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.42, 17, 0, TAU); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 44, H * 0.42); ctx.lineTo(W / 2 - 20, H * 0.42);
  ctx.moveTo(W / 2 + 20, H * 0.42); ctx.lineTo(W / 2 + 44, H * 0.42);
  ctx.moveTo(W / 2, H * 0.42 - 34); ctx.lineTo(W / 2, H * 0.42 - 20); ctx.stroke();
  const fpmY = H * 0.42 - Math.sin(S.pitch) * 150;
  ctx.strokeStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(W / 2, fpmY, 9, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 - 22, fpmY); ctx.lineTo(W / 2 - 9, fpmY); ctx.moveTo(W / 2 + 9, fpmY); ctx.lineTo(W / 2 + 22, fpmY); ctx.stroke();
  // objective marker with distance
  const obj = objective();
  const p = project(obj.x, obj.y, obj.z);
  const dist = Math.hypot(obj.x - S.x, obj.z - S.z);
  ctx.save();
  if (p && p.x > 60 && p.x < W - 60 && p.y > 60 && p.y < H - 60) {
    ctx.translate(p.x, p.y - clamp(120 * p.s, 34, 130));
  } else {
    const bearing = Math.atan2(obj.x - S.x, obj.z - S.z);
    const rel = angNorm(bearing - S.heading);
    ctx.translate(W / 2 + clamp(Math.sin(rel) * 430, -430, 430), 132);
    ctx.rotate(clamp(rel, -1.2, 1.2));
  }
  ctx.fillStyle = '#ffc93c'; ctx.shadowColor = 'rgba(255,190,40,0.9)'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(-13, -8); ctx.lineTo(13, -8); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.restore();
  ctx.fillStyle = 'rgba(8,22,36,0.66)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 190, 96, 380, 34, 9); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.font = 'bold 16px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(`${obj.label}   ·   ${(dist / 1000).toFixed(1)} km`, W / 2, 118);
  // score / time / rings, top left; throttle + fuel, bottom left
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(8,22,36,0.62)';
  ctx.beginPath(); ctx.roundRect(22, 16, 252, 86, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px Verdana';
  ctx.fillText('SCORE ' + S.score, 38, 46);
  ctx.font = 'bold 15px Verdana'; ctx.fillStyle = '#cfe3ee';
  const mm = Math.floor(S.runTime / 60), ss = Math.floor(S.runTime % 60);
  ctx.fillText(`TIME ${mm}:${String(ss).padStart(2, '0')}    RINGS ${S.ring}/${RINGS.length}`, 38, 72);
  ctx.fillStyle = '#ffd76a';
  for (let i = 0; i < RINGS.length; i++) {
    ctx.beginPath(); ctx.arc(46 + i * 26, 90, 8, 0, TAU);
    if (i < S.ring) ctx.fill(); else { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  if (S.cam !== 'cockpit') { ctx.fillStyle = 'rgba(8,22,36,0.62)';
  ctx.beginPath(); ctx.roundRect(22, H - 104, 252, 82, 10); ctx.fill();
  ctx.fillStyle = '#cfe3ee'; ctx.font = 'bold 12px Verdana';
  ctx.fillText('THROTTLE', 38, H - 78); ctx.fillText('FUEL', 38, H - 40);
  ctx.fillStyle = '#26313d'; ctx.fillRect(122, H - 90, 136, 15); ctx.fillRect(122, H - 52, 136, 15);
  ctx.fillStyle = '#38e0d0'; ctx.fillRect(122, H - 90, 136 * S.throttle, 15);
  ctx.fillStyle = S.fuel < 22 ? '#ff5a4d' : '#ffb04d'; ctx.fillRect(122, H - 52, 136 * S.fuel / 100, 15); }
  // warnings
  const ground = Math.max(terrainHeight(S.x, S.z), 0);
  let warn = '';
  if (S.speed < 34) warn = '⚠ STALL — nose down, add power';
  else if (S.alt - ground < 90 && S.alt > ground + 12) warn = '⚠ TERRAIN';
  else if (S.fuel < 18) warn = '⚠ LOW FUEL';
  if (warn && Math.sin(S.time * 6) > -0.4) {
    ctx.fillStyle = 'rgba(160,26,18,0.88)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 230, 140, 460, 38, 9); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(warn, W / 2, 165);
  }
  if (S.msgT > 0) {
    ctx.fillStyle = 'rgba(8,22,36,0.72)';
    const msgY = S.cam === 'cockpit' ? H - 252 : H - 74;
    ctx.beginPath(); ctx.roundRect(W / 2 - 330, msgY, 660, 42, 10); ctx.fill();
    ctx.fillStyle = '#fff8dc'; ctx.font = 'bold 18px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(S.msg, W / 2, msgY + 27);
  }
  drawMinimap();
}
function drawMinimap() {
  const mx = W - 196, my = 16, mw = 174, mh = 150;
  ctx.fillStyle = 'rgba(8,30,48,0.72)';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,240,0.55)'; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.clip();
  const mapX = x => mx + ((x + 6500) / 13000) * mw;
  const mapY = z => my + mh - ((z + 3500) / 20500) * mh;
  for (const isl of ISLANDS) {
    ctx.fillStyle = '#4d9e63';
    ctx.beginPath(); ctx.ellipse(mapX(isl.x), mapY(isl.z), isl.r / 13000 * mw, isl.r / 20500 * mh, 0, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#f5f7f8'; ctx.fillRect(mapX(RUNWAY.x) - 2, mapY(RUNWAY.z) - 8, 4, 16);
  RINGS.forEach((r, i) => {
    ctx.strokeStyle = r.done ? '#38ff7a' : i === S.ring ? '#ffc93c' : 'rgba(64,224,208,0.8)';
    ctx.lineWidth = i === S.ring ? 3 : 2;
    ctx.beginPath(); ctx.arc(mapX(r.x), mapY(r.z), i === S.ring ? 7 : 5, 0, TAU); ctx.stroke();
  });
  ctx.save(); ctx.translate(mapX(S.x), mapY(S.z)); ctx.rotate(S.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-6, 7); ctx.lineTo(0, 3); ctx.lineTo(6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#cfe3ee'; ctx.font = 'bold 11px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('MAIL ROUTE', mx + 10, my + 17);
}

// ---------- screens ----------
function panel(wdt, hgt) {
  ctx.fillStyle = 'rgba(6,20,34,0.88)';
  ctx.beginPath(); ctx.roundRect(W / 2 - wdt / 2, H / 2 - hgt / 2, wdt, hgt, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,60,0.75)'; ctx.lineWidth = 2.5; ctx.stroke();
}
function drawTitle() {
  panel(820, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 30px Verdana';
  ctx.fillText('✉  ARCHIPELAGO AIR MAIL  ✉', W / 2, H / 2 - 196);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 64px Verdana';
  ctx.fillText('RING RUN', W / 2, H / 2 - 128);
  ctx.fillStyle = '#cfe3ee'; ctx.font = '19px Verdana';
  ctx.fillText('Fly the mail through 8 golden rings over the islands,', W / 2, H / 2 - 84);
  ctx.fillText('then land on runway 36 at Harbour Island before the fuel runs dry.', W / 2, H / 2 - 56);
  ctx.textAlign = 'left'; ctx.font = 'bold 18px Verdana'; ctx.fillStyle = '#fff3c4';
  const lines = [
    ['W / S or ↑ ↓', 'pitch the nose'], ['A / D or ← →', 'bank and turn'],
    ['SHIFT / CTRL', 'throttle up / down'], ['Hold mouse', 'steer with the mouse'],
    ['B', 'air brake'], ['C', 'chase ⇄ cockpit camera'], ['P pause · M mute · R restart', ''],
  ];
  lines.forEach(([k, v], i) => {
    ctx.fillStyle = '#38e0d0'; ctx.fillText(k, W / 2 - 330, H / 2 - 8 + i * 34);
    ctx.fillStyle = '#e8f4fc'; ctx.fillText(v, W / 2 - 40, H / 2 - 8 + i * 34);
  });
  const pulse = 0.75 + Math.sin(S.time * 3.4) * 0.25;
  ctx.fillStyle = `rgba(255,201,60,${pulse})`; ctx.font = 'bold 25px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('Press ENTER or click to take off', W / 2, H / 2 + 238);
  if (S.best) { ctx.fillStyle = '#cfe3ee'; ctx.font = 'bold 16px Verdana'; ctx.fillText('Best score: ' + S.best, W / 2, H / 2 + 202); }
}
function drawEnd() {
  panel(780, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = S.landed ? '#7dff8a' : '#ff8a7a'; ctx.font = 'bold 54px Verdana';
  ctx.fillText(S.landed ? 'MAIL DELIVERED!' : 'ROUTE ENDED', W / 2, H / 2 - 140);
  ctx.fillStyle = '#ffffff'; ctx.font = '19px Verdana';
  ctx.fillText(S.endNote || '', W / 2, H / 2 - 92);
  ctx.font = 'bold 30px Verdana'; ctx.fillStyle = '#ffd76a';
  ctx.fillText('SCORE  ' + S.score, W / 2, H / 2 - 30);
  ctx.font = 'bold 22px Verdana'; ctx.fillStyle = '#cfe3ee';
  const mm = Math.floor(S.runTime / 60), ss = Math.floor(S.runTime % 60);
  ctx.fillText(`Rings ${S.ring}/${RINGS.length}   ·   Time ${mm}:${String(ss).padStart(2, '0')}   ·   Fuel left ${Math.round(S.fuel)}%`, W / 2, H / 2 + 14);
  ctx.fillText('Grade: ' + S.grade, W / 2, H / 2 + 56);
  ctx.fillText('Best score: ' + S.best, W / 2, H / 2 + 96);
  const pulse = 0.75 + Math.sin(S.time * 3.4) * 0.25;
  ctx.fillStyle = `rgba(255,201,60,${pulse})`; ctx.font = 'bold 24px Verdana';
  ctx.fillText('Press ENTER to fly the route again', W / 2, H / 2 + 162);
}
function draw() {
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake * 2, (Math.random() - 0.5) * S.shake * 2);
  drawSky();
  drawClouds();
  drawTerrain();
  drawRunway();
  drawScatter();
  drawRings();
  if (S.cam === 'chase') { drawShadow(); drawPlane(); } else drawCockpit();
  ctx.restore();
  if (S.mode === 'play' || S.mode === 'pause') drawHUD();
  if (S.mode === 'title') drawTitle();
  if (S.mode === 'end') drawEnd();
  if (S.mode === 'pause') {
    panel(420, 170);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 40px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2 - 8);
    ctx.font = '18px Verdana'; ctx.fillStyle = '#cfe3ee';
    ctx.fillText('Press P to keep flying', W / 2, H / 2 + 36);
  }
}

// ---------- screenshot poses (deterministic, real renders of this code) ----------
if (SHOT) {
  const poses = {
    title: { mode: 'title', x: 0, z: 900, alt: 420, heading: 0.12, pitch: 0.05, roll: -0.18, speed: 74, throttle: 0.8, cam: 'chase' },
    chase: { mode: 'play', x: -1020, z: 3020, alt: 448, heading: -0.56, pitch: 0.05, roll: -0.34, speed: 88, throttle: 0.86, cam: 'chase', ring: 1, score: 1240, runTime: 47, fuel: 86 },
    cockpit: { mode: 'play', x: 420, z: 6100, alt: 520, heading: -0.22, pitch: 0.06, roll: 0.30, speed: 94, throttle: 0.9, cam: 'cockpit', ring: 3, score: 2980, runTime: 96, fuel: 74 },
    landing: { mode: 'play', x: 880, z: 13250, alt: 395, heading: -0.10, pitch: -0.10, roll: 0.08, speed: 58, throttle: 0.38, cam: 'chase', ring: 8, score: 5420, runTime: 168, fuel: 41 },
  };
  Object.assign(S, poses[SHOT] || poses.chase);
  RINGS.forEach((r, i) => { r.done = i < S.ring; });
  S.time = 12.4; S.prop = 0.7; S.msg = SHOT === 'landing' ? 'All mail delivered — now land at Harbour Island!' : 'Ring cleared! +512';
  S.msgT = SHOT === 'title' ? 0 : 3;
  draw();
  document.title = 'shot-ready';
} else {
  let last = performance.now();
  const frame = now => {
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (S.mode === 'title') { // gentle attract flight behind the title
      S.time += dt; S.prop += dt * 30; S.heading = Math.sin(S.time * 0.07) * 0.5;
      S.x = Math.sin(S.time * 0.05) * 900; S.z = 1600 + Math.cos(S.time * 0.04) * 700;
      S.roll = Math.cos(S.time * 0.07) * 0.3; S.alt = 430 + Math.sin(S.time * 0.3) * 36;
    } else update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
