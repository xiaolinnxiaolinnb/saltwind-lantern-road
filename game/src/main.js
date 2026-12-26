// Game loop, input, movement, driving, interaction and the day/night clock.
"use strict";

const canvas = document.getElementById("world");
const ctx = canvas.getContext("2d");
const minimap = document.getElementById("minimap");
const bigmap = document.getElementById("bigmap");
const $ = (id) => document.getElementById(id);

SW.buildTerrainCanvas();

const state = {
  started: false,
  player: { x: 560, y: 2020, angle: -Math.PI / 2, walk: 0, color: "#c9503c", hat: "#ffd166", stamina: 1 },
  cart: { x: 760, y: 2020, angle: 0, speed: 0, wheel: 0 },
  driving: false,
  cam: { x: 700, y: 1900 },
  zoom: 0.92,
  keys: {},
  mouse: { x: 0, y: 0, down: false },
  collected: {},
  coins: 0,
  lighthouseLit: false,
  fireworks: false,
  dayTime: 0.34,               // 0 dawn · 0.5 noon · 1 midnight
  night: 0,
  sunset: 0,
  toastUntil: 0,
  stepTimer: 0,
  elapsed: 0,
};
SW.state = state;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function showToast(text, seconds) {
  const toast = $("toast");
  toast.textContent = text;
  toast.style.opacity = "1";
  state.toastUntil = performance.now() + (seconds || 4.2) * 1000;
}

function refreshQuestHud() {
  const q = SW.quest.current();
  $("quest-title").textContent = SW.quest.finished ? "The Lantern Road is lit ✦" : q.title;
  $("quest-body").textContent = SW.quest.finished
    ? "Free roam: collect shells, visit every landmark, sail the cart at dusk."
    : q.body;
  $("quest-progress").textContent = SW.quest.progressText();
  $("stat-shards").textContent = "◆ " + SW.quest.shards + "/3 shards";
}

function advanceQuest() {
  const done = SW.quest.current();
  showToast(done.toast, 5);
  SW.audio.fanfare();
  SW.quest.stage++;
  if (SW.quest.stage >= SW.questStages.length) {
    SW.quest.finished = true;
    state.fireworks = true;
    state.dayTime = 0.86;
    const mins = Math.max(1, Math.round(state.elapsed / 60));
    $("win-summary").textContent =
      "You crossed the archipelago, fused the shards and relit the lighthouse in " +
      mins + " minute" + (mins === 1 ? "" : "s") + ", gathering " + state.coins +
      " shells along the way. The whole road glows amber tonight.";
    $("win-screen").classList.remove("hidden");
  }
  refreshQuestHud();
}

// ---- input ---------------------------------------------------------------
window.addEventListener("keydown", (e) => {
  state.keys[e.key.toLowerCase()] = true;
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) e.preventDefault();
  if (e.key.toLowerCase() === "m") $("bigmap-wrap").classList.toggle("hidden");
  if (e.key.toLowerCase() === "n") state.dayTime = state.dayTime < 0.6 ? 0.88 : 0.34;
  if (e.key.toLowerCase() === "f") toggleCart();
  if (e.key.toLowerCase() === "e") interact();
});
window.addEventListener("keyup", (e) => { state.keys[e.key.toLowerCase()] = false; });
canvas.addEventListener("mousemove", (e) => { state.mouse.x = e.clientX; state.mouse.y = e.clientY; });
canvas.addEventListener("mousedown", () => { state.mouse.down = true; SW.audio.start(); });
window.addEventListener("mouseup", () => { state.mouse.down = false; });
canvas.addEventListener("wheel", (e) => {
  state.zoom = SW.clamp(state.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.42, 1.6);
}, { passive: true });

$("start-button").addEventListener("click", startGame);
$("win-button").addEventListener("click", () => $("win-screen").classList.add("hidden"));

function startGame() {
  state.started = true;
  SW.quest.startedAt = performance.now();
  $("start-screen").classList.add("hidden");
  SW.audio.start();
  SW.audio.bell();
  showToast("Morning in Gullhaven. Keeper Mara is waiting by the harbor house.", 4.5);
  refreshQuestHud();
}

// ---- interaction ---------------------------------------------------------
function nearestInteractable() {
  const p = state.player;
  for (const id of ["shard-a", "shard-b", "shard-c"]) {
    if (state.collected[id]) continue;
    const l = SW.landmarkById(id);
    if (SW.dist(p.x, p.y, l.x, l.y) < 78) return { kind: "shard", id, label: "E — take the lantern shard ◆" };
  }
  for (const v of SW.villagers) {
    if (SW.dist(p.x, p.y, v.x, v.y) < 84) return { kind: "villager", villager: v, label: "E — talk to " + v.name };
  }
  if (!state.driving && SW.dist(p.x, p.y, state.cart.x, state.cart.y) < 96) {
    return { kind: "cart", label: "F — climb into the sail-cart " };
  }
  return null;
}

function interact() {
  if (!state.started) return;
  const hit = nearestInteractable();
  if (!hit) return;
  if (hit.kind === "shard") {
    state.collected[hit.id] = true;
    SW.quest.shards++;
    SW.audio.shard();
    showToast("Lantern shard gathered ◆  (" + SW.quest.shards + " of 3)", 3.4);
    if (SW.quest.stage === 1 && SW.quest.shards >= 3) advanceQuest();
    refreshQuestHud();
  } else if (hit.kind === "villager") {
    showToast(hit.villager.name + ": “" + hit.villager.line + "”", 4.6);
    SW.audio.bell();
    if (SW.quest.stage === 0 && hit.villager.name === "Keeper Mara") advanceQuest();
  } else if (hit.kind === "cart") {
    toggleCart();
  }
}

function toggleCart() {
  if (!state.started) return;
  if (state.driving) {
    state.driving = false;
    state.player.x = state.cart.x + Math.cos(state.cart.angle + Math.PI / 2) * 58;
    state.player.y = state.cart.y + Math.sin(state.cart.angle + Math.PI / 2) * 58;
    state.cart.speed = 0;
    showToast("You hop down from the sail-cart.", 2.4);
  } else if (SW.dist(state.player.x, state.player.y, state.cart.x, state.cart.y) < 110) {
    state.driving = true;
    SW.audio.cartBell();
    showToast("Sail up! W/S drive, A/D steer — she flies on the amber road.", 3.6);
  }
  $("stat-mode").textContent = state.driving ? " Sail-cart" : " On foot";
}

// ---- movement ------------------------------------------------------------
function passable(x, y) {
  if (x < 40 || y < 40 || x > SW.WORLD_W - 40 || y > SW.WORLD_H - 40) return false;
  if (SW.isDeepWater(x, y) && !SW.onBridge(x, y)) return false;
  for (const house of SW.houses) {
    if (SW.dist(x, y, house.x, house.y) < 40) return false;
  }
  return true;
}

function movePlayer(dt) {
  const p = state.player;
  let dx = 0, dy = 0;
  if (state.keys["w"] || state.keys["arrowup"]) dy -= 1;
  if (state.keys["s"] || state.keys["arrowdown"]) dy += 1;
  if (state.keys["a"] || state.keys["arrowleft"]) dx -= 1;
  if (state.keys["d"] || state.keys["arrowright"]) dx += 1;
  if (state.mouse.down) {                       // hold mouse: walk toward cursor
    const wx = state.cam.x + (state.mouse.x - canvas.width / 2) / state.zoom;
    const wy = state.cam.y + (state.mouse.y - canvas.height / 2) / state.zoom;
    if (SW.dist(p.x, p.y, wx, wy) > 30) { dx = wx - p.x; dy = wy - p.y; }
  }
  const len = Math.hypot(dx, dy);
  const sprinting = (state.keys["shift"]) && p.stamina > 0.02 && len > 0;
  p.stamina = SW.clamp(p.stamina + (sprinting ? -dt * 0.32 : dt * 0.22), 0, 1);
  if (len > 0) {
    dx /= len; dy /= len;
    const inShallows = !SW.isLand(p.x, p.y);
    const speed = (sprinting ? 330 : 205) * (inShallows ? 0.55 : 1) * (SW.onRoad(p.x, p.y) ? 1.12 : 1);
    const nx = p.x + dx * speed * dt, ny = p.y + dy * speed * dt;
    if (passable(nx, p.y)) p.x = nx;
    if (passable(p.x, ny)) p.y = ny;
    p.angle = Math.atan2(dy, dx);
    p.walk += dt * (sprinting ? 13 : 9.5);
    state.stepTimer -= dt;
    if (state.stepTimer <= 0) {
      state.stepTimer = sprinting ? 0.24 : 0.34;
      if (inShallows) SW.audio.splash(); else SW.audio.step();
    }
  }
}

function driveCart(dt) {
  const cart = state.cart;
  const onRoad = SW.onRoad(cart.x, cart.y);
  const topSpeed = onRoad ? 560 : 265;
  if (state.keys["w"] || state.keys["arrowup"]) cart.speed += 340 * dt;
  else if (state.keys["s"] || state.keys["arrowdown"]) cart.speed -= 300 * dt;
  else cart.speed -= cart.speed * dt * 0.55;
  cart.speed = SW.clamp(cart.speed, -170, topSpeed);
  const steer = (state.keys["a"] || state.keys["arrowleft"] ? -1 : 0) +
                (state.keys["d"] || state.keys["arrowright"] ? 1 : 0);
  if (Math.abs(cart.speed) > 4) {
    cart.angle += steer * dt * 1.85 * Math.sign(cart.speed) * SW.clamp(Math.abs(cart.speed) / 260, 0.35, 1);
  }
  const nx = cart.x + Math.cos(cart.angle) * cart.speed * dt;
  const ny = cart.y + Math.sin(cart.angle) * cart.speed * dt;
  if (passable(nx, ny) || SW.onBridge(nx, ny)) { cart.x = nx; cart.y = ny; }
  else cart.speed *= -0.25;
  cart.wheel += cart.speed * dt / 15;
  state.player.x = cart.x; state.player.y = cart.y;
  state.player.angle = cart.angle;
  if (Math.abs(cart.speed) > 420 && Math.random() < dt * 2) SW.audio.cartBell();
}

function updateVillagers(dt, time) {
  for (const v of SW.villagers) {
    v.wait -= dt;
    const d = SW.dist(v.x, v.y, v.tx, v.ty);
    if (d < 8) {
      if (v.wait <= 0) {
        v.tx = v.home[0] + (Math.random() - 0.5) * 240;
        v.ty = v.home[1] + (Math.random() - 0.5) * 170;
        if (!SW.isLand(v.tx, v.ty)) { v.tx = v.home[0]; v.ty = v.home[1]; }
        v.wait = 2 + Math.random() * 4;
      }
    } else {
      v.x += ((v.tx - v.x) / d) * 52 * dt;
      v.y += ((v.ty - v.y) / d) * 52 * dt;
      v.walk += dt * 7;
    }
    void time;
  }
}

function checkQuestArrival() {
  if (SW.quest.finished || SW.quest.stage === 0 || SW.quest.stage === 1) return;
  const target = SW.quest.targetPoint(state);
  if (SW.dist(state.player.x, state.player.y, target.x, target.y) < 130) {
    if (target.id === "lighthouse") state.lighthouseLit = true;
    advanceQuest();
  }
}

function collectShells() {
  for (const s of SW.shells) {
    if (!s.taken && SW.dist(state.player.x, state.player.y, s.x, s.y) < 44) {
      s.taken = true;
      state.coins++;
      SW.audio.coin();
      $("stat-coins").textContent = "◉ " + state.coins + " shells";
    }
  }
}

function updateClock(dt) {
  state.dayTime = (state.dayTime + dt / 420) % 1;      // a full day in 7 minutes
  const t = state.dayTime;
  state.night = SW.clamp((t - 0.72) / 0.16, 0, 1) * SW.clamp((1.02 - t) / 0.1, 0, 1);
  if (t < 0.12) state.night = 1 - t / 0.12;
  state.sunset = Math.max(0, 1 - Math.abs(t - 0.74) / 0.09);
  const label = t < 0.14 ? "☾ Night" : t < 0.3 ? " Dawn" : t < 0.58 ? "☀ Morning"
    : t < 0.7 ? "☀ Afternoon" : t < 0.82 ? "◐ Dusk" : "☾ Night";
  $("clock").textContent = label + " · Day 1" + (state.driving ? " · sailing the road" : "");
}

// Screenshot presets: ?shot=cover|drive|lighthouse|map stages a real scene.
function applyShotPreset() {
  const shot = new URLSearchParams(location.search).get("shot");
  if (!shot) return;
  startGame();
  state.frozen = true;   // staged scene: render and animate, but do not simulate
  $("toast").style.opacity = "0";
  if (shot === "cover") {
    state.player.x = 688; state.player.y = 2006; state.player.angle = -0.6;
    state.cam.x = 760; state.cam.y = 1820; state.zoom = 0.62;
    state.dayTime = 0.36;
  } else if (shot === "drive") {
    SW.quest.stage = 2; state.collected = { "shard-a": 1, "shard-b": 1, "shard-c": 1 };
    SW.quest.shards = 3;
    state.driving = true;
    state.cart.x = 1446; state.cart.y = 1336; state.cart.angle = -1.38; state.cart.speed = 430;
    state.player.x = state.cart.x; state.player.y = state.cart.y;
    state.cam.x = 1440; state.cam.y = 1210; state.zoom = 0.8; state.dayTime = 0.52;
    $("stat-mode").textContent = " Sail-cart";
  } else if (shot === "lighthouse") {
    SW.quest.stage = 3; SW.quest.shards = 3;
    state.collected = { "shard-a": 1, "shard-b": 1, "shard-c": 1 };
    state.player.x = 2646; state.player.y = 826; state.player.angle = -0.9;
    state.cart.x = 2560; state.cart.y = 910; state.cart.angle = -0.5;
    state.cam.x = 2660; state.cam.y = 700; state.zoom = 0.8; state.dayTime = 0.8;
  } else if (shot === "map") {
    SW.quest.stage = 4; SW.quest.shards = 3; state.lighthouseLit = true;
    state.collected = { "shard-a": 1, "shard-b": 1, "shard-c": 1 };
    state.player.x = 2280; state.player.y = 1680;
    state.cam.x = 2280; state.cam.y = 1680; state.zoom = 0.8; state.dayTime = 0.84;
    $("bigmap-wrap").classList.remove("hidden");
  }
  refreshQuestHud();
}

// ---- main loop -------------------------------------------------------------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const time = now / 1000;
  if (state.started && !state.frozen) {
    state.elapsed += dt;
    if (state.driving) driveCart(dt); else movePlayer(dt);
    updateVillagers(dt, time);
    checkQuestArrival();
    collectShells();
    updateClock(dt);
    const focus = state.driving ? state.cart : state.player;
    const lookAhead = state.driving ? 0.35 : 0.12;
    state.cam.x = SW.lerp(state.cam.x, focus.x + Math.cos(focus.angle) * 90 * lookAhead * 3, 1 - Math.pow(0.0015, dt));
    state.cam.y = SW.lerp(state.cam.y, focus.y + Math.sin(focus.angle) * 90 * lookAhead * 3, 1 - Math.pow(0.0015, dt));
    state.cam.x = SW.clamp(state.cam.x, 200, SW.WORLD_W - 200);
    state.cam.y = SW.clamp(state.cam.y, 160, SW.WORLD_H - 160);
    const target = SW.quest.targetPoint(state);
    const meters = Math.round(SW.dist(state.player.x, state.player.y, target.x, target.y) / 10);
    $("quest-distance").textContent = SW.quest.finished ? "" :
      "➤ " + target.name + " · " + meters + " m " + compassWord(target);
    const hit = state.driving ? { label: "F — hop down from the sail-cart" } : nearestInteractable();
    const prompt = $("prompt");
    if (hit) { prompt.textContent = hit.label; prompt.style.opacity = "1"; }
    else prompt.style.opacity = "0";
    $("stamina-bar").style.width = Math.round(state.player.stamina * 100) + "%";
    if (now > state.toastUntil) $("toast").style.opacity = "0";
  } else if (state.started && state.frozen) {
    updateClock(0);
    const target = SW.quest.targetPoint(state);
    const meters = Math.round(SW.dist(state.player.x, state.player.y, target.x, target.y) / 10);
    $("quest-distance").textContent = "➤ " + target.name + " · " + meters + " m " + compassWord(target);
    const hit = state.driving ? { label: "F — hop down from the sail-cart" } : nearestInteractable();
    const prompt = $("prompt");
    if (hit) { prompt.textContent = hit.label; prompt.style.opacity = "1"; }
  } else {
    state.cam.x = 900 + Math.sin(time * 0.07) * 420;   // slow title-screen pan
    state.cam.y = 1500 + Math.cos(time * 0.05) * 380;
    state.zoom = 0.55;
    updateClock(0);
  }
  SW.renderWorld(ctx, state, { cam: state.cam, zoom: state.zoom, w: canvas.width, h: canvas.height, time });
  SW.paintMap(minimap.getContext("2d"), minimap.width, minimap.height, state, false);
  if (!$("bigmap-wrap").classList.contains("hidden")) {
    SW.paintMap(bigmap.getContext("2d"), bigmap.width, bigmap.height, state, true);
  }
  requestAnimationFrame(frame);
}

function compassWord(target) {
  const dx = target.x - state.player.x, dy = target.y - state.player.y;
  const ns = dy < -40 ? "north" : dy > 40 ? "south" : "";
  const ew = dx < -40 ? "west" : dx > 40 ? "east" : "";
  return ns && ew ? ns + ew : ns || ew || "here";
}

refreshQuestHud();
applyShotPreset();
requestAnimationFrame(frame);
