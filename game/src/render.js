// Canvas renderer: terrain, roads and bridges, towns, landmarks, people, the
// sail-cart, weather, day/night light, the minimap and the full archipelago map.
"use strict";

SW.terrainColor = function terrainColor(h, x, y) {
  if (h < -0.34) return "#0d4a66";
  if (h < -0.16) return "#14607f";
  if (h < -0.02) return "#1d7d99";
  if (h < 0.045) return "#ecd9a0";                    // sand shore
  if (h < 0.16) return "#8fce6e";                     // meadow
  if (h < 0.34) return "#63b45e";                     // grass
  if (h < 0.55) return "#478f52";                     // deep green hills
  return "#7d9b6a";                                   // high downs
};

// Pre-render the whole archipelago once; each frame blits the visible slice.
SW.buildTerrainCanvas = function buildTerrainCanvas() {
  const scale = 0.25;
  const c = document.createElement("canvas");
  c.width = SW.WORLD_W * scale; c.height = SW.WORLD_H * scale;
  const g = c.getContext("2d");
  const step = 5;
  for (let y = 0; y < SW.WORLD_H; y += step) {
    for (let x = 0; x < SW.WORLD_W; x += step) {
      g.fillStyle = SW.terrainColor(SW.heightAt(x + step / 2, y + step / 2), x, y);
      g.fillRect(x * scale, y * scale, step * scale + 1, step * scale + 1);
    }
  }
  SW.terrainCanvas = c;
  SW.terrainScale = scale;
};

SW.drawRoads = function drawRoads(g, cam) {
  const trace = (road) => {
    g.beginPath();
    road.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  };
  g.lineJoin = "round"; g.lineCap = "round";
  for (const road of SW.allRoads) {           // bridge deck under water crossings
    trace(road); g.strokeStyle = "#8a5a3c"; g.lineWidth = 54; g.stroke();
  }
  for (const road of SW.allRoads) {           // packed-earth road surface
    trace(road); g.strokeStyle = "#d9b77c"; g.lineWidth = 42; g.stroke();
    trace(road); g.strokeStyle = "#e8cd97"; g.lineWidth = 32; g.stroke();
  }
  for (const road of SW.allRoads) {           // amber lantern guide dashes
    trace(road); g.strokeStyle = "rgba(255,170,60,0.85)"; g.lineWidth = 5;
    g.setLineDash([26, 30]); g.lineDashOffset = -performance.now() / 28; g.stroke();
    g.setLineDash([]);
  }
  // Bridge posts where the road crosses water.
  g.fillStyle = "#6e452a";
  for (const road of SW.allRoads) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = SW.dist(ax, ay, bx, by);
      for (let d = 30; d < len; d += 64) {
        const x = SW.lerp(ax, bx, d / len), y = SW.lerp(ay, by, d / len);
        if (SW.isLand(x, y)) continue;
        g.beginPath(); g.arc(x - 24, y + 16, 7, 0, 6.29); g.arc(x + 24, y + 16, 7, 0, 6.29); g.fill();
      }
    }
  }
};

SW.drawHouse = function drawHouse(g, house, night) {
  g.save(); g.translate(house.x, house.y); g.rotate(house.angle);
  g.fillStyle = "rgba(20,40,30,0.28)";
  g.beginPath(); g.ellipse(6, house.h * 0.62, house.w * 0.62, 12, 0, 0, 6.29); g.fill();
  g.fillStyle = house.wall;
  g.fillRect(-house.w / 2, -house.h / 2, house.w, house.h);
  g.fillStyle = house.roof;                                  // pitched roof
  g.beginPath();
  g.moveTo(-house.w / 2 - 7, -house.h / 2 + 4);
  g.lineTo(0, -house.h / 2 - house.h * 0.62);
  g.lineTo(house.w / 2 + 7, -house.h / 2 + 4);
  g.closePath(); g.fill();
  g.fillStyle = "rgba(0,0,0,0.16)";
  g.beginPath();
  g.moveTo(0, -house.h / 2 - house.h * 0.62);
  g.lineTo(house.w / 2 + 7, -house.h / 2 + 4);
  g.lineTo(0, -house.h / 2 + 4); g.closePath(); g.fill();
  g.fillStyle = night > 0.45 ? "#ffd166" : "#7a4a2e";        // lit windows at night
  g.fillRect(-house.w / 4 - 5, -4, 10, 12);
  g.fillRect(house.w / 4 - 5, -4, 10, 12);
  g.fillStyle = "#6e452a";
  g.fillRect(-6, house.h / 2 - 18, 12, 18);
  g.restore();
};

SW.drawTree = function drawTree(g, tree) {
  const s = tree.s;
  g.fillStyle = "rgba(20,50,30,0.25)";
  g.beginPath(); g.ellipse(tree.x + 7 * s, tree.y + 9 * s, 17 * s, 7 * s, 0, 0, 6.29); g.fill();
  g.fillStyle = "#6e452a";
  g.fillRect(tree.x - 3 * s, tree.y - 6 * s, 6 * s, 14 * s);
  if (tree.pine) {
    g.fillStyle = tree.hue > 0.5 ? "#2c6e49" : "#357a4e";
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * s, top = tree.y - (44 - i * 13) * s;
      g.beginPath();
      g.moveTo(tree.x - w / 2, top + 22 * s);
      g.lineTo(tree.x, top);
      g.lineTo(tree.x + w / 2, top + 22 * s);
      g.closePath(); g.fill();
    }
  } else {
    const greens = ["#4da653", "#5fb85a", "#3f9e57", "#77c25e"];
    g.fillStyle = greens[(tree.hue * 4) | 0];
    g.beginPath(); g.arc(tree.x, tree.y - 24 * s, 21 * s, 0, 6.29); g.fill();
    g.fillStyle = "rgba(255,255,255,0.16)";
    g.beginPath(); g.arc(tree.x - 7 * s, tree.y - 31 * s, 11 * s, 0, 6.29); g.fill();
    if (tree.hue > 0.72) {                                   // blossom trees
      g.fillStyle = "#ffb7cd";
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + tree.hue * 9;
        g.beginPath(); g.arc(tree.x + Math.cos(a) * 14 * s, tree.y - 24 * s + Math.sin(a) * 11 * s, 5 * s, 0, 6.29); g.fill();
      }
    }
  }
};

SW.drawLandmark = function drawLandmark(g, l, state, time) {
  const night = state.night;
  if (l.kind === "lighthouse") {
    g.fillStyle = "rgba(20,40,30,0.3)";
    g.beginPath(); g.ellipse(l.x + 10, l.y + 34, 46, 14, 0, 0, 6.29); g.fill();
    for (let i = 0; i < 5; i++) {                            // striped tower
      g.fillStyle = i % 2 ? "#e8e2d2" : "#c94a4a";
      const w = 44 - i * 4;
      g.fillRect(l.x - w / 2, l.y + 30 - (i + 1) * 30, w, 30);
    }
    g.fillStyle = "#2c3e50"; g.fillRect(l.x - 17, l.y - 142, 34, 22);
    const lit = state.lighthouseLit || night > 0.4;
    g.fillStyle = lit ? "#ffe9a1" : "#9fb6c4";
    g.beginPath(); g.arc(l.x, l.y - 131, 11, 0, 6.29); g.fill();
    g.fillStyle = "#2c3e50";
    g.beginPath(); g.moveTo(l.x - 22, l.y - 142); g.lineTo(l.x, l.y - 168); g.lineTo(l.x + 22, l.y - 142); g.fill();
    if (lit) {                                               // rotating beam
      const a = time * 0.35;
      const grad = g.createRadialGradient(l.x, l.y - 131, 10, l.x, l.y - 131, 520);
      grad.addColorStop(0, "rgba(255,233,161,0.5)"); grad.addColorStop(1, "rgba(255,233,161,0)");
      g.fillStyle = grad;
      g.beginPath(); g.moveTo(l.x, l.y - 131);
      g.arc(l.x, l.y - 131, 520, a - 0.16, a + 0.16); g.closePath(); g.fill();
    }
  } else if (l.kind === "windmill") {
    for (const [ox, oy, s] of [[-120, 30, 0.8], [0, -10, 1.05], [125, 40, 0.72]]) {
      const x = l.x + ox, y = l.y + oy;
      g.fillStyle = "rgba(20,40,30,0.28)";
      g.beginPath(); g.ellipse(x + 8, y + 44 * s, 42 * s, 12 * s, 0, 0, 6.29); g.fill();
      g.fillStyle = "#f3e5c8";
      g.beginPath();
      g.moveTo(x - 30 * s, y + 44 * s); g.lineTo(x - 17 * s, y - 58 * s);
      g.lineTo(x + 17 * s, y - 58 * s); g.lineTo(x + 30 * s, y + 44 * s);
      g.closePath(); g.fill();
      g.fillStyle = "#b5563c";
      g.beginPath(); g.moveTo(x - 24 * s, y - 56 * s); g.lineTo(x, y - 86 * s); g.lineTo(x + 24 * s, y - 56 * s); g.fill();
      g.save(); g.translate(x, y - 48 * s); g.rotate(time * 0.7 + ox);
      g.fillStyle = "#fff7e6"; g.strokeStyle = "#8a5a3c"; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(9 * s, -14 * s); g.lineTo(13 * s, -58 * s); g.lineTo(0, -58 * s);
        g.closePath(); g.fill(); g.stroke();
      }
      g.restore();
      g.fillStyle = night > 0.45 ? "#ffd166" : "#6e452a";
      g.fillRect(x - 7 * s, y + 12 * s, 14 * s, 20 * s);
    }
  } else if (l.kind === "harbor") {
    g.fillStyle = "#8a5a3c";                                 // pier + boats
    g.fillRect(l.x - 150, l.y + 66, 300, 20);
    for (let i = 0; i < 7; i++) g.fillRect(l.x - 140 + i * 46, l.y + 66, 8, 44);
    for (const [ox, oy, c] of [[-105, 128, "#c95d4a"], [10, 142, "#2e6f9e"], [115, 126, "#e0a458"]]) {
      const bob = Math.sin(time * 1.6 + ox) * 3;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(l.x + ox - 34, l.y + oy + bob); g.lineTo(l.x + ox + 34, l.y + oy + bob);
      g.lineTo(l.x + ox + 20, l.y + oy + 20 + bob); g.lineTo(l.x + ox - 20, l.y + oy + 20 + bob);
      g.closePath(); g.fill();
      g.strokeStyle = "#6e452a"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(l.x + ox, l.y + oy + bob); g.lineTo(l.x + ox, l.y + oy - 52 + bob); g.stroke();
      g.fillStyle = "#fff7e6";
      g.beginPath();
      g.moveTo(l.x + ox, l.y + oy - 52 + bob); g.lineTo(l.x + ox, l.y + oy - 4 + bob);
      g.lineTo(l.x + ox + 26, l.y + oy - 6 + bob); g.closePath(); g.fill();
    }
  } else if (l.kind === "market" || l.kind === "festival") {
    const stalls = l.kind === "market" ? 8 : 6;
    for (let i = 0; i < stalls; i++) {
      const a = (i / stalls) * Math.PI * 2;
      const x = l.x + Math.cos(a) * 118, y = l.y + Math.sin(a) * 88;
      const colors = ["#c94a6e", "#ffb85c", "#4ab0c9", "#7ee2a8", "#c3a6ff"];
      g.fillStyle = "#8a5a3c"; g.fillRect(x - 30, y - 6, 60, 30);
      g.fillStyle = colors[i % colors.length];
      g.beginPath(); g.moveTo(x - 38, y - 4); g.lineTo(x, y - 40); g.lineTo(x + 38, y - 4); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,0.55)";
      g.beginPath(); g.moveTo(x - 13, y - 17); g.lineTo(x, y - 40); g.lineTo(x + 13, y - 17); g.closePath(); g.fill();
    }
    // Lantern strings over the plaza.
    for (let ring = 0; ring < 2; ring++) {
      const r = 70 + ring * 55;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + ring * 0.17;
        const x = l.x + Math.cos(a) * r, y = l.y + Math.sin(a) * r * 0.74 - 34;
        const glow = 0.55 + 0.45 * Math.sin(time * 2.4 + i * 1.7);
        g.fillStyle = night > 0.3 ? `rgba(255,${190 + (glow * 50) | 0},90,${0.75 + glow * 0.25})` : "#ffb85c";
        g.beginPath(); g.arc(x, y, 6, 0, 6.29); g.fill();
      }
    }
    g.fillStyle = "#6e452a"; g.fillRect(l.x - 5, l.y - 96, 10, 96);
    g.fillStyle = "#ffd166"; g.beginPath(); g.arc(l.x, l.y - 104, 13, 0, 6.29); g.fill();
  } else if (l.kind === "observatory") {
    g.fillStyle = "#dfe6ea";
    g.fillRect(l.x - 44, l.y - 20, 88, 58);
    g.beginPath(); g.arc(l.x, l.y - 20, 46, Math.PI, 0); g.fill();
    g.fillStyle = "#2c3e50"; g.fillRect(l.x - 8, l.y - 72, 16, 30);
    g.save(); g.translate(l.x, l.y - 44); g.rotate(-0.7);
    g.fillStyle = "#8a9ba8"; g.fillRect(0, -8, 86, 16);
    g.fillStyle = "#ffd166"; g.fillRect(78, -10, 10, 20);
    g.restore();
  } else if (l.kind === "shard" && !state.collected[l.id]) {
    const bob = Math.sin(time * 2.6 + l.x) * 7;
    const grad = g.createRadialGradient(l.x, l.y - 26 + bob, 4, l.x, l.y - 26 + bob, 78);
    grad.addColorStop(0, "rgba(255,205,110,0.85)"); grad.addColorStop(1, "rgba(255,205,110,0)");
    g.fillStyle = grad; g.beginPath(); g.arc(l.x, l.y - 26 + bob, 78, 0, 6.29); g.fill();
    g.fillStyle = "#ffcf6e"; g.strokeStyle = "#b5762a"; g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(l.x, l.y - 62 + bob); g.lineTo(l.x + 17, l.y - 26 + bob);
    g.lineTo(l.x, l.y + 4 + bob); g.lineTo(l.x - 17, l.y - 26 + bob);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#fff3d6";
    g.beginPath(); g.moveTo(l.x, l.y - 62 + bob); g.lineTo(l.x + 17, l.y - 26 + bob); g.lineTo(l.x, l.y - 26 + bob); g.fill();
  }
};

SW.drawPerson = function drawPerson(g, p, time, isPlayer) {
  const bob = Math.abs(Math.sin(p.walk)) * 4;
  g.fillStyle = "rgba(20,40,30,0.3)";
  g.beginPath(); g.ellipse(p.x, p.y + 16, 15, 6, 0, 0, 6.29); g.fill();
  const legSwing = Math.sin(p.walk) * 8;
  g.strokeStyle = "#3c4a5a"; g.lineWidth = 6; g.lineCap = "round";
  g.beginPath();
  g.moveTo(p.x - 5, p.y + 2 - bob); g.lineTo(p.x - 5 + legSwing * 0.6, p.y + 15);
  g.moveTo(p.x + 5, p.y + 2 - bob); g.lineTo(p.x + 5 - legSwing * 0.6, p.y + 15);
  g.stroke();
  g.fillStyle = p.color;                                     // coat
  g.beginPath();
  g.moveTo(p.x - 12, p.y + 6 - bob); g.lineTo(p.x - 9, p.y - 18 - bob);
  g.lineTo(p.x + 9, p.y - 18 - bob); g.lineTo(p.x + 12, p.y + 6 - bob);
  g.closePath(); g.fill();
  g.strokeStyle = p.color; g.lineWidth = 6;                  // arms
  g.beginPath();
  g.moveTo(p.x - 10, p.y - 14 - bob); g.lineTo(p.x - 16, p.y + 2 - bob - legSwing * 0.4);
  g.moveTo(p.x + 10, p.y - 14 - bob); g.lineTo(p.x + 16, p.y + 2 - bob + legSwing * 0.4);
  g.stroke();
  g.fillStyle = "#f2c49b";                                   // head
  g.beginPath(); g.arc(p.x, p.y - 27 - bob, 10, 0, 6.29); g.fill();
  g.fillStyle = p.hat;                                       // hat
  g.beginPath(); g.ellipse(p.x, p.y - 34 - bob, 15, 5, 0, 0, 6.29); g.fill();
  g.fillRect(p.x - 8, p.y - 44 - bob, 16, 11);
  if (isPlayer) {                                            // carried lantern
    const lx = p.x + 20, ly = p.y - 2 - bob + Math.sin(time * 3) * 2;
    const grad = g.createRadialGradient(lx, ly, 2, lx, ly, 46);
    grad.addColorStop(0, "rgba(255,214,130,0.9)"); grad.addColorStop(1, "rgba(255,214,130,0)");
    g.fillStyle = grad; g.beginPath(); g.arc(lx, ly, 46, 0, 6.29); g.fill();
    g.fillStyle = "#ffd166"; g.fillRect(lx - 5, ly - 7, 10, 14);
    g.strokeStyle = "#8a5a2a"; g.lineWidth = 2; g.strokeRect(lx - 5, ly - 7, 10, 14);
    g.fillStyle = "#fff3d6";
    g.font = "bold 13px Georgia"; g.textAlign = "center";
    g.fillText("▼ YOU", p.x, p.y - 56 - bob);
  }
};

SW.drawCart = function drawCart(g, cart, time, occupied) {
  g.save(); g.translate(cart.x, cart.y); g.rotate(cart.angle);
  g.fillStyle = "rgba(20,40,30,0.3)";
  g.beginPath(); g.ellipse(4, 22, 52, 15, 0, 0, 6.29); g.fill();
  g.fillStyle = "#8a5a3c";                                   // wooden hull on wheels
  g.beginPath();
  g.moveTo(-46, 8); g.lineTo(42, 8); g.lineTo(56, -8); g.lineTo(-38, -10);
  g.closePath(); g.fill();
  g.fillStyle = "#a8744a"; g.fillRect(-40, -16, 84, 10);
  for (const wx of [-30, 30]) {                              // spoked wheels
    g.save(); g.translate(wx, 18); g.rotate(cart.wheel);
    g.strokeStyle = "#5e3d22"; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, 15, 0, 6.29); g.stroke();
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 4;
      g.beginPath(); g.moveTo(-Math.cos(a) * 14, -Math.sin(a) * 14);
      g.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); g.stroke();
    }
    g.restore();
  }
  g.strokeStyle = "#6e452a"; g.lineWidth = 5;                // mast
  g.beginPath(); g.moveTo(2, -12); g.lineTo(2, -104); g.stroke();
  const billow = Math.sin(time * 2.2) * 7 + Math.min(16, Math.abs(cart.speed) * 0.05);
  g.fillStyle = "#fff3d6";                                   // the sail
  g.beginPath();
  g.moveTo(4, -102);
  g.quadraticCurveTo(52 + billow, -64, 40, -16);
  g.lineTo(4, -16); g.closePath(); g.fill();
  g.strokeStyle = "#e0b96e"; g.lineWidth = 2; g.stroke();
  g.fillStyle = "#c94a6e";                                   // pennant
  g.beginPath(); g.moveTo(2, -104); g.lineTo(30, -97 + Math.sin(time * 6) * 3); g.lineTo(2, -90); g.fill();
  g.fillStyle = "#ffd166";                                   // bow lantern
  g.beginPath(); g.arc(52, -16, 7, 0, 6.29); g.fill();
  g.restore();
  if (occupied) {
    const p = { x: cart.x, y: cart.y - 8, walk: 0, color: "#c9503c", hat: "#ffd166" };
    SW.drawPerson(g, p, time, true);
  }
};

SW.drawLabel = function drawLabel(g, x, y, text, accent) {
  g.font = "bold 17px Georgia";
  const w = g.measureText(text).width + 22;
  g.fillStyle = "rgba(8,32,44,0.78)";
  g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 30, 15); g.fill();
  g.strokeStyle = accent ? "#ffb85c" : "rgba(255,217,138,0.55)"; g.lineWidth = accent ? 2.4 : 1.2; g.stroke();
  g.fillStyle = "#fff3d6"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, x, y + 1);
  g.textBaseline = "alphabetic";
};

// The full frame: water shimmer, terrain slice, roads, sorted sprites, light.
SW.renderWorld = function renderWorld(g, state, view) {
  const { cam, zoom, w, h, time } = view;
  const night = state.night;
  g.fillStyle = night > 0.6 ? "#07293d" : "#14607f";
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h / 2); g.scale(zoom, zoom); g.translate(-cam.x, -cam.y);
  const viewL = cam.x - w / zoom / 2 - 120, viewR = cam.x + w / zoom / 2 + 120;
  const viewT = cam.y - h / zoom / 2 - 160, viewB = cam.y + h / zoom / 2 + 120;
  const inView = (x, y, m) => x > viewL - (m || 0) && x < viewR + (m || 0) && y > viewT - (m || 0) && y < viewB + (m || 0);

  // Animated water sparkle under everything.
  g.fillStyle = "rgba(255,255,255,0.20)";
  for (let i = 0; i < 130; i++) {
    const x = viewL + ((i * 733 + time * 26) % Math.max(1, viewR - viewL));
    const y = viewT + ((i * 389) % Math.max(1, viewB - viewT));
    if (!SW.isLand(x, y)) g.fillRect(x, y, 16 + (i % 4) * 7, 2.4);
  }

  const ts = SW.terrainScale;
  g.imageSmoothingEnabled = true;
  g.drawImage(SW.terrainCanvas, 0, 0, SW.WORLD_W, SW.WORLD_H);
  void ts;

  SW.drawRoads(g, cam);

  for (const f of SW.flowers) {
    if (!inView(f.x, f.y)) continue;
    g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, 3.2, 0, 6.29); g.fill();
  }
  for (const s of SW.shells) {
    if (s.taken || !inView(s.x, s.y)) continue;
    const bob = Math.sin(time * 3 + s.bob) * 2.5;
    g.fillStyle = "#ffd166"; g.strokeStyle = "#b5762a"; g.lineWidth = 1.6;
    g.beginPath(); g.arc(s.x, s.y + bob, 8, 0, 6.29); g.fill(); g.stroke();
    g.fillStyle = "#b5762a"; g.font = "bold 10px Georgia"; g.textAlign = "center";
    g.fillText("◉", s.x, s.y + bob + 3.5);
  }

  // Y-sorted sprites so the character walks behind roofs and tree canopies.
  const sprites = [];
  for (const house of SW.houses) if (inView(house.x, house.y, 90)) sprites.push({ y: house.y + 20, draw: () => SW.drawHouse(g, house, night) });
  for (const tree of SW.trees) if (inView(tree.x, tree.y, 70)) sprites.push({ y: tree.y + 10, draw: () => SW.drawTree(g, tree) });
  for (const rock of SW.rocks) if (inView(rock.x, rock.y, 50)) sprites.push({
    y: rock.y, draw: () => {
      g.fillStyle = "#8d99a4";
      g.beginPath(); g.ellipse(rock.x, rock.y, 15 * rock.s, 10 * rock.s, rock.a, 0, 6.29); g.fill();
      g.fillStyle = "rgba(255,255,255,0.25)";
      g.beginPath(); g.ellipse(rock.x - 4 * rock.s, rock.y - 4 * rock.s, 8 * rock.s, 5 * rock.s, rock.a, 0, 6.29); g.fill();
    },
  });
  for (const l of SW.landmarks) {
    if (["shard", "person", "cart"].includes(l.kind)) {
      if (l.kind === "shard") sprites.push({ y: l.y, draw: () => SW.drawLandmark(g, l, state, time) });
      continue;
    }
    if (inView(l.x, l.y, 320)) sprites.push({ y: l.y + 30, draw: () => SW.drawLandmark(g, l, state, time) });
  }
  for (const v of SW.villagers) if (inView(v.x, v.y, 80)) sprites.push({ y: v.y + 14, draw: () => SW.drawPerson(g, v, time, false) });
  sprites.push({ y: state.cart.y + 18, draw: () => SW.drawCart(g, state.cart, time, state.driving) });
  if (!state.driving) sprites.push({ y: state.player.y + 14, draw: () => SW.drawPerson(g, state.player, time, true) });
  sprites.sort((a, b) => a.y - b.y).forEach((s) => s.draw());

  // Quest beacon: a pillar of light and a bouncing marker on the target.
  const target = SW.quest.targetPoint(state);
  if (!SW.quest.finished) {
    const grad = g.createLinearGradient(0, target.y - 320, 0, target.y);
    grad.addColorStop(0, "rgba(255,190,90,0)"); grad.addColorStop(1, "rgba(255,190,90,0.45)");
    g.fillStyle = grad; g.fillRect(target.x - 15, target.y - 320, 30, 320);
    g.strokeStyle = "rgba(255,190,90,0.9)"; g.lineWidth = 3.5;
    g.beginPath(); g.ellipse(target.x, target.y + 8, 40 + Math.sin(time * 3.4) * 6, 15, 0, 0, 6.29); g.stroke();
    const bounce = Math.abs(Math.sin(time * 3.2)) * 16;
    g.fillStyle = "#ffb85c"; g.strokeStyle = "#8a5410"; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(target.x, target.y - 92 - bounce);
    g.lineTo(target.x + 17, target.y - 124 - bounce);
    g.lineTo(target.x - 17, target.y - 124 - bounce);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#5e3a08"; g.font = "bold 19px Georgia"; g.textAlign = "center";
    g.fillText("!", target.x, target.y - 104 - bounce);
  }

  // Landmark name plates, readable at a glance in screenshots.
  for (const l of SW.landmarks) {
    if (l.kind === "shard" || l.kind === "cart" || l.kind === "person") continue;
    if (!inView(l.x, l.y, 60)) continue;
    const lift = l.kind === "lighthouse" ? 196 : l.kind === "windmill" ? 128 : 92;
    SW.drawLabel(g, l.x, l.y - lift, l.icon + " " + l.name, target && l.id === target.id);
  }
  for (const v of SW.villagers) {
    if (inView(v.x, v.y, 40)) SW.drawLabel(g, v.x, v.y - 66, v.name, false);
  }

  // Fireflies and petals drifting through the scene.
  for (let i = 0; i < 70; i++) {
    const x = viewL + ((i * 541 + time * (14 + (i % 5) * 5)) % Math.max(1, viewR - viewL));
    const y = viewT + ((i * 307 + Math.sin(time + i) * 26) % Math.max(1, viewB - viewT));
    g.fillStyle = night > 0.4 ? "rgba(255,230,150,0.9)" : "rgba(255,183,205,0.75)";
    g.beginPath(); g.arc(x, y, night > 0.4 ? 2.6 : 3.4, 0, 6.29); g.fill();
  }

  // Fireworks once the festival opens.
  if (state.fireworks) {
    for (let burst = 0; burst < 5; burst++) {
      const cycle = (time * 0.45 + burst * 0.37) % 1;
      const cx = 3180 + Math.sin(burst * 2.4) * 300, cy = 1620 + Math.cos(burst * 1.9) * 130;
      const colors = ["#ffd166", "#ff8fab", "#7ee2a8", "#8ecbff", "#c3a6ff"];
      g.fillStyle = colors[burst % colors.length];
      g.globalAlpha = 1 - cycle;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        g.beginPath();
        g.arc(cx + Math.cos(a) * cycle * 150, cy + Math.sin(a) * cycle * 150 + cycle * cycle * 60, 4, 0, 6.29);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  g.restore();

  // Dusk/night grade plus a warm lantern pool around the player.
  if (night > 0.03) {
    g.fillStyle = `rgba(10,18,52,${night * 0.42})`;
    g.fillRect(0, 0, w, h);
    const px = w / 2 + (state.player.x - cam.x) * zoom;
    const py = h / 2 + (state.player.y - cam.y) * zoom;
    const grad = g.createRadialGradient(px, py, 30, px, py, 330);
    grad.addColorStop(0, `rgba(255,200,110,${night * 0.30})`);
    grad.addColorStop(1, "rgba(255,200,110,0)");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  }
  if (state.sunset > 0.03) {
    g.fillStyle = `rgba(255,120,60,${state.sunset * 0.16})`;
    g.fillRect(0, 0, w, h);
  }
};

// Shared map painting for the minimap and the full-screen map.
SW.paintMap = function paintMap(g, w, h, state, detailed) {
  const sx = w / SW.WORLD_W, sy = h / SW.WORLD_H;
  g.fillStyle = "#14506b"; g.fillRect(0, 0, w, h);
  g.drawImage(SW.terrainCanvas, 0, 0, w, h);
  g.lineJoin = "round"; g.lineCap = "round";
  for (const road of SW.allRoads) {
    g.beginPath();
    road.forEach(([x, y], i) => i ? g.lineTo(x * sx, y * sy) : g.moveTo(x * sx, y * sy));
    g.strokeStyle = "#e8cd97"; g.lineWidth = detailed ? 7 : 3.4; g.stroke();
    g.strokeStyle = "#ffaa3c"; g.lineWidth = detailed ? 2.6 : 1.4;
    g.setLineDash([7, 6]); g.stroke(); g.setLineDash([]);
  }
  // Route from the player to the quest target, drawn over the road network.
  const target = SW.quest.targetPoint(state);
  if (!SW.quest.finished) {
    g.beginPath();
    g.moveTo(state.player.x * sx, state.player.y * sy);
    g.lineTo(target.x * sx, target.y * sy);
    g.strokeStyle = "rgba(255,120,60,0.95)"; g.lineWidth = detailed ? 3.4 : 2;
    g.setLineDash([2, 7]); g.stroke(); g.setLineDash([]);
    g.fillStyle = "#ffb85c"; g.strokeStyle = "#8a5410"; g.lineWidth = 2;
    g.beginPath(); g.arc(target.x * sx, target.y * sy, detailed ? 13 : 8, 0, 6.29); g.fill(); g.stroke();
    g.fillStyle = "#5e3a08"; g.font = `bold ${detailed ? 15 : 10}px Georgia`;
    g.textAlign = "center"; g.fillText("!", target.x * sx, target.y * sy + (detailed ? 5 : 3.5));
  }
  for (const l of SW.landmarks) {
    if (l.kind === "shard" && state.collected[l.id]) continue;
    if (l.kind === "person" || l.kind === "cart") continue;
    g.font = `${detailed ? 21 : 12}px Georgia`; g.textAlign = "center";
    g.fillText(l.icon, l.x * sx, l.y * sy + 4);
    if (detailed) {
      g.font = "bold 15px Georgia";
      const tw = g.measureText(l.name).width + 14;
      g.fillStyle = "rgba(8,32,44,0.82)";
      g.beginPath(); g.roundRect(l.x * sx - tw / 2, l.y * sy + 12, tw, 24, 12); g.fill();
      g.fillStyle = "#fff3d6";
      g.fillText(l.name, l.x * sx, l.y * sy + 29);
    }
  }
  // The sail-cart and the player arrow.
  g.font = `${detailed ? 20 : 12}px Georgia`; g.textAlign = "center";
  g.fillText("", state.cart.x * sx, state.cart.y * sy + 4);
  g.save();
  g.translate(state.player.x * sx, state.player.y * sy);
  g.rotate(state.player.angle + Math.PI / 2);
  g.fillStyle = "#ffffff"; g.strokeStyle = "#c9503c"; g.lineWidth = 2;
  g.beginPath();
  const r = detailed ? 13 : 8;
  g.moveTo(0, -r); g.lineTo(r * 0.7, r); g.lineTo(0, r * 0.45); g.lineTo(-r * 0.7, r);
  g.closePath(); g.fill(); g.stroke();
  g.restore();
  if (detailed) {
    g.fillStyle = "rgba(8,32,44,0.85)";
    g.beginPath(); g.roundRect(14, 14, 330, 42, 12); g.fill();
    g.fillStyle = "#ffd98a"; g.font = "bold 21px Georgia"; g.textAlign = "left";
    g.fillText(" The Saltwind Archipelago", 28, 42);
  }
};
