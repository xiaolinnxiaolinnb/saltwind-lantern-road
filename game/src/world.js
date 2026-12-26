// Saltwind world data: one archipelago, its islands, roads, landmarks and towns.
// Everything is generated from a fixed seed so every player crosses the same world.
"use strict";
const SW = window.SW = {};

SW.WORLD_W = 3600;
SW.WORLD_H = 2600;

// Deterministic random source for trees, rocks, houses and shells.
SW.makeRng = function makeRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
};
SW.rng = SW.makeRng(20261226);
SW.clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
SW.lerp = (a, b, t) => a + (b - a) * t;
SW.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Islands are soft ellipses; heightAt blends them into one height field.
SW.islands = [
  { x: 620,  y: 1880, rx: 560, ry: 430, lift: 1.00, name: "Gullhaven Isle" },
  { x: 1450, y: 2050, rx: 520, ry: 380, lift: 0.92, name: "Tern Flats" },
  { x: 1320, y: 1120, rx: 640, ry: 520, lift: 1.05, name: "Windmill Downs" },
  { x: 2280, y: 1650, rx: 560, ry: 470, lift: 0.98, name: "Market Reach" },
  { x: 2620, y: 720,  rx: 620, ry: 500, lift: 1.12, name: "Lantern Head" },
  { x: 760,  y: 620,  rx: 520, ry: 420, lift: 0.95, name: "Pinewatch" },
  { x: 3200, y: 2050, rx: 430, ry: 380, lift: 0.90, name: "Festival Strand" },
  { x: 1900, y: 420,  rx: 420, ry: 300, lift: 0.85, name: "Observatory Cay" },
];

SW.heightAt = function heightAt(x, y) {
  let h = -0.55;
  for (const isle of SW.islands) {
    const dx = (x - isle.x) / isle.rx;
    const dy = (y - isle.y) / isle.ry;
    const d = dx * dx + dy * dy;
    if (d < 1.6) h = Math.max(h, isle.lift * (1 - d) - 0.08);
  }
  // Gentle rolling detail so meadows and hills read as terrain, not flat shapes.
  h += 0.045 * Math.sin(x * 0.006 + y * 0.004) + 0.03 * Math.cos(y * 0.009 - x * 0.003);
  return h;
};
SW.isLand = (x, y) => SW.heightAt(x, y) > 0.02;
SW.isDeepWater = (x, y) => SW.heightAt(x, y) < -0.16;

// Landmarks: the named places the route, map and quests all point at.
SW.landmarks = [
  { id: "harbor",     name: "Gullhaven Harbor",  icon: "◎", x: 560,  y: 1960, kind: "harbor" },
  { id: "keeper",     name: "Keeper Mara",       icon: "✦", x: 660,  y: 1840, kind: "person" },
  { id: "shard-a",    name: "Lantern Shard",     icon: "◆", x: 980,  y: 1560, kind: "shard" },
  { id: "shard-b",    name: "Lantern Shard",     icon: "◆", x: 1180, y: 900,  kind: "shard" },
  { id: "shard-c",    name: "Lantern Shard",     icon: "◆", x: 1740, y: 1420, kind: "shard" },
  { id: "windmill",   name: "Three Windmills",   icon: "✿", x: 1420, y: 1080, kind: "windmill" },
  { id: "market",     name: "Night Market",      icon: "★", x: 2280, y: 1680, kind: "market" },
  { id: "lighthouse", name: "Lantern Lighthouse",icon: "▲", x: 2760, y: 620,  kind: "lighthouse" },
  { id: "observatory",name: "Star Observatory",  icon: "✧", x: 1920, y: 430,  kind: "observatory" },
  { id: "pinewatch",  name: "Pinewatch Village", icon: "♣", x: 760,  y: 640,  kind: "village" },
  { id: "festival",   name: "Festival Strand",   icon: "✺", x: 3180, y: 2020, kind: "festival" },
  { id: "cart",       name: "Sail-Cart",         icon: "", x: 760,  y: 2020, kind: "cart" },
];
SW.landmarkById = (id) => SW.landmarks.find((l) => l.id === id);

// The Lantern Road: one amber route crossing bridges between every island.
SW.roadRoute = [
  [560, 1960], [760, 2020], [1010, 2040], [1280, 1980], [1450, 1880],
  [1500, 1640], [1440, 1380], [1420, 1080], [1620, 900], [1920, 640],
  [1920, 430], [2160, 520], [2440, 560], [2760, 620],
];
SW.branchRoutes = [
  [[1420, 1080], [1120, 880], [860, 720], [760, 640]],                    // to Pinewatch
  [[1500, 1640], [1820, 1660], [2080, 1680], [2280, 1680]],              // to Night Market
  [[2280, 1680], [2620, 1820], [2920, 1940], [3180, 2020]],              // to Festival Strand
  [[2280, 1680], [2420, 1320], [2560, 940], [2760, 620]],                // market to lighthouse
];
SW.allRoads = [SW.roadRoute, ...SW.branchRoutes];

SW.distanceToRoad = function distanceToRoad(x, y) {
  let best = Infinity;
  for (const road of SW.allRoads) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const vx = bx - ax, vy = by - ay;
      const t = SW.clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy), 0, 1);
      best = Math.min(best, SW.dist(x, y, ax + vx * t, ay + vy * t));
    }
  }
  return best;
};
SW.onRoad = (x, y) => SW.distanceToRoad(x, y) < 46;
SW.onBridge = (x, y) => !SW.isLand(x, y) && SW.distanceToRoad(x, y) < 40;

// Towns: clusters of houses with colored roofs around the landmark centers.
SW.towns = [
  { x: 580, y: 1900, n: 16, spread: 210, roofs: ["#2e6f9e", "#c95d4a", "#e0a458", "#4a8f7a"] },
  { x: 1420, y: 1180, n: 12, spread: 200, roofs: ["#b5563c", "#d99a4e", "#7a5fa0", "#4a8f7a"] },
  { x: 2280, y: 1680, n: 18, spread: 240, roofs: ["#c94a6e", "#e0a458", "#2e6f9e", "#8f4a9e"] },
  { x: 760, y: 660, n: 12, spread: 190, roofs: ["#3f7a52", "#8a5a3c", "#c95d4a", "#2e6f9e"] },
  { x: 2620, y: 820, n: 10, spread: 190, roofs: ["#e8e2d2", "#c95d4a", "#2e6f9e", "#e0a458"] },
  { x: 3180, y: 2020, n: 10, spread: 190, roofs: ["#c94a6e", "#ffb85c", "#4ab0c9", "#7ee2a8"] },
];

SW.houses = [];
for (const town of SW.towns) {
  let placed = 0, guard = 0;
  while (placed < town.n && guard++ < 400) {
    const a = SW.rng() * Math.PI * 2;
    const r = 60 + SW.rng() * town.spread;
    const x = town.x + Math.cos(a) * r, y = town.y + Math.sin(a) * r * 0.78;
    if (!SW.isLand(x, y) || SW.distanceToRoad(x, y) < 62) continue;
    if (SW.houses.some((h) => SW.dist(x, y, h.x, h.y) < 74)) continue;
    SW.houses.push({
      x, y, w: 44 + SW.rng() * 26, h: 36 + SW.rng() * 20,
      roof: town.roofs[(SW.rng() * town.roofs.length) | 0],
      wall: ["#f3e5c8", "#eed9b8", "#f7ecd9", "#e8d3ae"][(SW.rng() * 4) | 0],
      angle: (SW.rng() - 0.5) * 0.5,
    });
    placed++;
  }
}

// Forest, rocks, flowers and shells scattered over the land, clear of the road.
SW.trees = [];
SW.rocks = [];
SW.flowers = [];
SW.shells = [];
for (let i = 0; i < 5200; i++) {
  const x = SW.rng() * SW.WORLD_W, y = SW.rng() * SW.WORLD_H;
  const h = SW.heightAt(x, y);
  if (h <= 0.03 || SW.distanceToRoad(x, y) < 52) continue;
  if (SW.houses.some((hh) => SW.dist(x, y, hh.x, hh.y) < 52)) continue;
  const roll = SW.rng();
  if (roll < 0.42 && SW.trees.length < 900) {
    SW.trees.push({ x, y, s: 0.75 + SW.rng() * 0.8, pine: h > 0.42 || SW.rng() < 0.3, hue: SW.rng() });
  } else if (roll < 0.52 && SW.rocks.length < 260) {
    SW.rocks.push({ x, y, s: 0.6 + SW.rng() * 1.1, a: SW.rng() * Math.PI });
  } else if (roll < 0.86 && SW.flowers.length < 1100) {
    SW.flowers.push({ x, y, c: ["#ffd166", "#ff8fab", "#c3a6ff", "#ffffff", "#ff9e6e"][(SW.rng() * 5) | 0] });
  }
}
for (let i = 0; i < 90; i++) {
  const road = SW.allRoads[(SW.rng() * SW.allRoads.length) | 0];
  const seg = (SW.rng() * (road.length - 1)) | 0;
  const t = SW.rng();
  const x = SW.lerp(road[seg][0], road[seg + 1][0], t) + (SW.rng() - 0.5) * 90;
  const y = SW.lerp(road[seg][1], road[seg + 1][1], t) + (SW.rng() - 0.5) * 90;
  if (SW.isLand(x, y)) SW.shells.push({ x, y, taken: false, bob: SW.rng() * 6.28 });
}

// Villagers who wander their home towns and have something to say.
SW.villagers = [
  { name: "Keeper Mara", x: 660, y: 1840, home: [660, 1840], color: "#2e6f9e", hat: "#ffd166",
    line: "The lantern road went dark last night. Three shards, then the lighthouse — go!" },
  { name: "Fisher Tom", x: 500, y: 2030, home: [500, 2030], color: "#4a8f7a", hat: "#e8e2d2",
    line: "Sail-cart's by the east gate. She flies on the road, sulks off it." },
  { name: "Miller Ana", x: 1360, y: 1140, home: [1360, 1140], color: "#b5563c", hat: "#ffffff",
    line: "Wind's perfect today. The mills could grind the whole sky." },
  { name: "Baker Jo", x: 2220, y: 1620, home: [2220, 1620], color: "#c94a6e", hat: "#ffe3a1",
    line: "Festival buns at dusk! If the road is lit, that is." },
  { name: "Stargazer Rue", x: 1920, y: 500, home: [1920, 500], color: "#5a4a9e", hat: "#c3a6ff",
    line: "I charted a new comet. It looks like a lantern, honestly." },
  { name: "Pinewatch Elder", x: 760, y: 700, home: [760, 700], color: "#3f7a52", hat: "#8a5a3c",
    line: "Walk the pines slowly. They tell you where the shells hide." },
];
for (const v of SW.villagers) { v.tx = v.x; v.ty = v.y; v.wait = SW.rng() * 3; v.walk = 0; }
