// Seeded world generation: nine connected regions in a 3x3 mountain pass.
export const W = 23, H = 15;
export const NAMES = ['Trailhead','Pine Shelf','Wind Col','Goat Steps','Frozen Tarn','Rope Bridge','Ash Slope','Deep Chasm','Summit Shrine'];
export const QUESTS = [
  { id:'relic', label:'Recover the Sun Relic (*) from the Summit Shrine', target:'*', done:'The Sun Relic is yours. The pass groans behind you — it has changed. Return home (<).' },
  { id:'curse', label:'Break the curse at the Summit Shrine (X)', target:'X', done:'The curse breaks with a sound like ice. The pass has changed behind you. Return home (<).' },
  { id:'beast', label:'Drive out the summit beast (M)', target:'M', done:'The beast flees over the ridge. The pass has changed behind you. Return home (<).' },
];
export function rng(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Exit gates: ice needs crampons, chasm needs rope. Key "region:dir".
export const GATES = { '3:S':'ice', '5:E':'ice', '6:S':'chasm', '8:E':'chasm' };

export function makeRegion(seed, region, quest){
  const rand = rng(seed * 7919 + region * 104729);
  const g = [];
  for (let y = 0; y < H; y++){ g.push([]); for (let x = 0; x < W; x++){
    let c = '.';
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c = '#';
    else if (x !== 11 && y !== 7 && rand() < 0.13) c = ['#','T','^','~'][Math.floor(rand() * 4)];
    g[y].push(c);
  }}
  const midX = 11, midY = 7, col = (region - 1) % 3, row = Math.floor((region - 1) / 3);
  const exits = {};
  if (row > 0) exits.N = [midX, 0];
  if (row < 2) exits.S = [midX, H - 1];
  if (col > 0) exits.W = [0, midY];
  if (col < 2) exits.E = [W - 1, midY];
  for (const [dir, [x, y]] of Object.entries(exits)){
    const gate = GATES[region + ':' + dir];
    g[y][x] = gate === 'ice' ? 'I' : gate === 'chasm' ? 'C' : '+';
  }
  const put = (x, y, c) => { g[y][x] = c; };
  if (region === 1){ put(2, midY, '<'); put(5, 4, '?'); }
  if (region === 2) put(17, 4, 'g');            // crampons
  if (region === 4) put(5, 11, 'r');            // rope
  if (region === 7) put(17, 11, 'a');          // ice axe (+damage)
  if (region === 9) put(midX, 4, quest.target);
  const beasts = [];
  if (region > 1 && region < 9){
    const n = region % 2 ? 2 : 1;
    for (let i = 0; i < n; i++){
      let x = 3 + Math.floor(rand() * 17), y = 2 + Math.floor(rand() * 11);
      if (g[y][x] !== '.'){ x = 15; y = 3 + i * 8; }
      beasts.push({ x, y, hp: 3 + (region > 5 ? 1 : 0), glyph: 'b' });
    }
  }
  return { grid: g, exits, beasts };
}

// The pass changes once the quest is settled: avalanche rubble and meltwater
// flood old routes, and fresh beasts move in. Corridors stay passable.
export function changePass(regions, seed){
  for (let region = 1; region <= 9; region++){
    const r = regions[region]; if (!r) continue;
    const rand = rng(seed * 31 + region * 977);
    let placed = 0;
    for (let tries = 0; tries < 80 && placed < 7; tries++){
      const x = 1 + Math.floor(rand() * (W - 2)), y = 1 + Math.floor(rand() * (H - 2));
      if (x === 11 || y === 7) continue;
      if (r.grid[y][x] === '.'){ r.grid[y][x] = placed % 2 ? '~' : 'A'; placed++; }
    }
    if (region > 1 && region < 9 && r.beasts.length < 3)
      r.beasts.push({ x: 19, y: 3, hp: 4, glyph: 'B' });
  }
}
