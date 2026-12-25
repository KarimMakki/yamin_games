/* The rooms. Every piece also stands on the opposite side of the room, turned half a circle, so no side is better than the other.
   Places are for the largest room (8 players) and move inwards in smaller ones. `min` leaves a piece out when there are fewer players.
   w and h are half the width and half the depth on the floor; `tall` is how high it stands. Nothing is so tall that it could hide a child. */
(function (root) {
  'use strict';
  /** Furniture that never falls over. */
  const SOLID = {
    bed: { w: 80, h: 112, tall: 38 }, chest: { w: 58, h: 32, tall: 38 }, sofa: { w: 186, h: 46, tall: 44 }, armchair: { w: 52, h: 48, tall: 44 }, table: { w: 74, h: 42, tall: 30, round: true },
    trunk: { w: 62, h: 36, tall: 40 }, cases: { w: 46, h: 40, tall: 50 }, horse: { w: 58, h: 28, tall: 44 }, bin: { w: 76, h: 36, tall: 40 },
  };
  /** Things to hide behind. hp: how much they can take, `again`: can be propped up. A strong throw counts double. */
  const FORT = {
    cushion: { w: 54, h: 17, tall: 48, hp: 3, again: true }, upright: { w: 18, h: 50, tall: 46, hp: 3, again: true }, blanket: { w: 86, h: 42, tall: 54, hp: 5 }, chair: { w: 28, h: 24, tall: 52, hp: 4 },
    box: { w: 36, h: 28, tall: 48, hp: 3 }, tower: { w: 32, h: 28, tall: 56, hp: 2 }, block: { w: 44, h: 24, tall: 46, hp: 3, again: true },
  };
  const ROOMS = {
    bedroom: {
      name: 'The Bedroom', line: 'Two beds and plenty of cushions', door: -0.5,
      solids: [['bed', -470, -150], ['chest', 480, -320, 4]],
      forts: [['blanket', 0, 0], ['cushion', -170, -215], ['upright', -245, 150], ['chair', 300, -320, 4], ['cushion', 90, -330, 6], ['cushion', -560, 95, 7]],
    },
    living: {
      name: 'The Living Room', line: 'Watch the robot vacuum: it eats pillows and spits them out', door: 0.55, vacuum: true, turns: { 5: 24 },
      solids: [['sofa', 0, 0], ['armchair', -520, -200], ['table', -350, 225, 4]],
      forts: [['upright', -368, -20], ['cushion', -90, -210], ['chair', -560, 60, 5], ['cushion', 520, -335, 6], ['chair', -190, 345, 7]],
    },
    attic: {
      name: 'The Attic', line: 'Wobbly boxes everywhere, and more special pillows', door: -0.66, special: 0.5,
      solids: [['cases', 0, 0], ['trunk', -520, 60, 4]],
      forts: [['tower', -200, -40], ['box', -130, -230], ['box', -330, 190], ['tower', -400, -170], ['blanket', 60, -320, 6], ['box', -560, -330, 6], ['tower', -80, 180], ['box', -600, 240, 7], ['tower', 440, -312, 4]],
    },
    playroom: {
      name: 'The Playroom', line: 'Run onto a trampoline to leap over everything', door: 0.3, turns: { 3: 28 },
      solids: [['horse', -500, 170], ['bin', -190, -318, 5]],
      forts: [['block', -150, -170], ['block', -390, -110], ['upright', 0, 0], ['block', -190, 235, 4], ['blanket', -560, -290, 6], ['cushion', -590, 30, 7]],
      springs: [[-250, 40]],
    },
  };
  /** How much smaller the room is, for each number of players. */
  const SCALE = [0, 0, 0.8, 0.83, 0.87, 0.91, 0.95, 1, 1], HW = 740, HH = 440;

  const build = (id, count) => {
    const room = ROOMS[id], s = SCALE[count], both = (list, make) => list.filter((p) => count >= (p[3] || 0)).flatMap(([kind, x, y]) => (x || y ? [make(kind, x * s, y * s, 0), make(kind, -x * s, -y * s, 1)] : [make(kind, 0, 0, 0)]));
    return {
      id, room, s, hw: HW * s, hh: HH * s, door: room.door * HW * s,
      solids: both(room.solids, (kind, x, y, twin) => ({ kind, x, y, twin, ...SOLID[kind] })),
      forts: both(room.forts, (kind, x, y, twin) => ({ kind, x, y, twin, ...FORT[kind], max: FORT[kind].hp, up: true, prop: 0, again: FORT[kind].again ? 2 : 0 })),
      springs: (room.springs || []).flatMap(([x, y]) => [{ x: x * s, y: y * s, r: 50 }, { x: -x * s, y: -y * s, r: 50 }]),
    };
  };
  const api = { ROOMS, SOLID, FORT, SCALE, build, IDS: Object.keys(ROOMS) };
  if (typeof module !== 'undefined') module.exports = api; else (root.Fort = root.Fort || {}).rooms = api;
})(typeof window === 'undefined' ? globalThis : window);
