// The five-stage Lantern Road quest: one clear task, one amber marker, always.
"use strict";

// Each stage names its target landmark; main.js advances the stage on arrival.
SW.questStages = [
  {
    title: "Wake at Gullhaven Harbor",
    body: "Find Keeper Mara by the blue-roofed harbor house and hear what went dark.",
    target: "keeper", action: "talk",
    toast: "Keeper Mara: “Three lantern shards fell along the road. Bring them home.”",
  },
  {
    title: "Gather the three lantern shards",
    body: "Follow the amber route north. Shards glow ◆ on the shore, the downs and the flats.",
    target: "shard-a", action: "collect-all",
    toast: "All three shards hum together. The windmills can fuse them.",
  },
  {
    title: "Fuse the shards at the Three Windmills",
    body: "Drive or walk to the windmills on the downs and let the sails do the work.",
    target: "windmill", action: "arrive",
    toast: "The sails spin the shards into one bright lantern heart.",
  },
  {
    title: "Relight the Lantern Lighthouse",
    body: "Carry the lantern heart east across the bridges to Lantern Head.",
    target: "lighthouse", action: "arrive",
    toast: "The lighthouse wakes! Light spills down the whole road.",
  },
  {
    title: "Open the festival at Festival Strand",
    body: "Race the lit road south through the Night Market to the strand. Dusk is coming.",
    target: "festival", action: "arrive",
    toast: "Fireworks over Festival Strand — the Lantern Road is lit again!",
  },
];

SW.quest = {
  stage: 0,
  shards: 0,
  startedAt: 0,
  finished: false,

  current() { return SW.questStages[Math.min(this.stage, SW.questStages.length - 1)]; },

  // Where the amber marker points right now (nearest uncollected shard mid-stage).
  targetPoint(state) {
    if (this.stage === 1) {
      let best = null, bestD = Infinity;
      for (const id of ["shard-a", "shard-b", "shard-c"]) {
        if (state.collected[id]) continue;
        const l = SW.landmarkById(id);
        const d = SW.dist(state.player.x, state.player.y, l.x, l.y);
        if (d < bestD) { bestD = d; best = l; }
      }
      if (best) return best;
    }
    return SW.landmarkById(this.current().target);
  },

  progressText() {
    if (this.stage === 1) return "◆ Lantern shards: " + this.shards + " / 3";
    if (this.finished) return "✦ Quest complete — free roam";
    return "Stage " + (this.stage + 1) + " of " + SW.questStages.length;
  },
};
