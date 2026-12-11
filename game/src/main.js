// When the Mountain Calls — turn-based ASCII roguelike. Arrow keys / WASD move,
// bump to attack, Space throws a stone at the nearest beast, . waits/rests, R new run.
import { W, H, NAMES, QUESTS, GATES, makeRegion, changePass } from './world.js';

const q = new URLSearchParams(location.search);
const seed = Number(q.get('seed')) || (1 + Math.floor(Math.random() * 99999));
const quest = QUESTS[seed % 3];
const S = {
  seed, quest, region: 1, x: 3, y: 7, hp: 12, maxHp: 12, stones: 3, turns: 0,
  gear: [], regions: {}, visited: new Set([1]), questDone: false, changed: false, over: null, bossHp: 6, curseHits: 0,
  log: ['The mountain called. You answered with a pack, three stones, and no plan worth naming.'],
};
const clue = `A true clue, carved at the Trailhead (?): "Crampons (g) in the Pine Shelf bite ice (I); a rope (r) on the Goat Steps crosses chasms (C). The way home will not be the way you came."`;
const region = () => S.regions[S.region] ??= makeRegion(seed, S.region, quest);
const say = m => { S.log.unshift(m); S.log = S.log.slice(0, 4); };
const has = g => S.gear.includes(g);

function move(dx, dy){
  if (S.over) return;
  const r = region(), nx = S.x + dx, ny = S.y + dy;
  const beast = r.beasts.find(b => b.x === nx && b.y === ny);
  if (beast) return attack(beast);
  if (S.region === 9 && quest.id === 'beast' && r.grid[ny]?.[nx] === 'M') return attackBoss();
  const c = r.grid[ny]?.[nx];
  if (c === undefined) return;
  if ('#T^~A'.includes(c)){ say(c === '~' ? 'Meltwater, waist-deep and spiteful. No crossing here.' : 'Blocked. The mountain is not negotiating.'); return; }
  if (c === 'I' && !has('crampons')){ say('Sheer ice (I). Without crampons (g) this is a slide, not a path.'); return; }
  if (c === 'C' && !has('rope')){ say('A chasm (C) drops into cloud. You need a rope (r).'); return; }
  if (c === '+' || c === 'I' || c === 'C') return cross(dx, dy);
  S.x = nx; S.y = ny; S.turns++;
  if (c === '<'){
    if (S.questDone) return end(true, 'You came down changed, carrying proof. The village pretends it always believed in you.');
    say('Home (<) — but the quest is unsettled. The mountain is still calling.');
  }
  if (c === '?') say(clue);
  if (c === 'g'){ S.gear.push('crampons'); r.grid[ny][nx] = '.'; say('Found crampons (g): ice gates (I) are now paths. Beasts on ice lose their footing — your blows there hit harder.'); }
  if (c === 'r'){ S.gear.push('rope'); r.grid[ny][nx] = '.'; say('Found a rope (r): chasm gates (C) are now crossings.'); }
  if (c === 'a'){ S.gear.push('ice axe'); r.grid[ny][nx] = '.'; say('Found an ice axe (a): +1 damage on every bump attack.'); }
  if (S.region === 9 && c === quest.target && quest.id !== 'beast'){
    if (quest.id === 'curse' && ++S.curseHits < 3){ say(`You strike the shrine (${S.curseHits}/3). The curse pushes back.`); hurt(1); }
    else settleQuest();
  }
  beastTurn();
}
function cross(dx, dy){
  const col = (S.region - 1) % 3, row = Math.floor((S.region - 1) / 3);
  S.region = (row + dy) * 3 + (col + dx) + 1;
  S.x = dx === 1 ? 1 : dx === -1 ? W - 2 : 11;
  S.y = dy === 1 ? 1 : dy === -1 ? H - 2 : 7;
  S.turns++; S.visited.add(S.region);
  say(`Region ${S.region}/9 — ${NAMES[S.region - 1]}.${S.changed ? ' It is not as you left it: rubble (A), new meltwater (~), fresh beasts (B).' : ''}`);
  beastTurn();
}
function damage(){ return 1 + (has('ice axe') ? 1 : 0) + (has('crampons') && S.region === 5 ? 1 : 0); }
function attack(b){
  S.turns++; b.hp -= damage();
  say(`You strike the beast for ${damage()}. ${b.hp > 0 ? `It has ${b.hp} HP left — finish it, stone it (Space), or step away and let it come to you.` : 'It folds into the snow.'}`);
  if (b.hp <= 0){ region().beasts = region().beasts.filter(x => x !== b); S.stones = Math.min(5, S.stones + 1); say('You pocket a sharp stone from its nest (+1 stone).'); }
  beastTurn();
}
function attackBoss(){
  S.turns++; S.bossHp -= damage();
  say(`You hit the summit beast for ${damage()} (${Math.max(0, S.bossHp)} HP left).`);
  if (S.bossHp <= 0){ region().grid[4][11] = '.'; settleQuest(); }
  else hurt(2);
}
function throwStone(){
  if (S.over) return;
  const r = region();
  const b = r.beasts.filter(b => Math.abs(b.x - S.x) + Math.abs(b.y - S.y) <= 4)
    .sort((a, b2) => Math.abs(a.x - S.x) + Math.abs(a.y - S.y) - Math.abs(b2.x - S.x) - Math.abs(b2.y - S.y))[0];
  if (!b){ say('No beast within stone range (4). Save the throw.'); return; }
  if (!S.stones){ say('Out of stones. Bump attacks and footwork remain.'); return; }
  S.stones--; S.turns++; b.hp -= 2;
  say(`Stone hits for 2 — the safe choice, while stones last. Beast HP ${Math.max(0, b.hp)}.`);
  if (b.hp <= 0) r.beasts = r.beasts.filter(x => x !== b);
  beastTurn();
}
function wait(){
  if (S.over) return;
  S.turns++;
  const near = region().beasts.some(b => Math.abs(b.x - S.x) + Math.abs(b.y - S.y) <= 1);
  if (!near && S.hp < S.maxHp){ S.hp++; say('You breathe, bind a cut, recover 1 HP. Resting is a tactic too.'); }
  else say('You wait, watching the beasts decide. They decide to come closer.');
  beastTurn();
}
function hurt(n){ S.hp -= n; if (S.hp <= 0) end(false, 'Death ends the run. The pass keeps your footprints for a day, then the snow edits them out.'); }
function beastTurn(){
  if (S.over) return;
  for (const b of region().beasts){
    const d = Math.abs(b.x - S.x) + Math.abs(b.y - S.y);
    if (d === 1){ say(`The beast (${b.glyph}) bites for 1. Trade blows, throw a stone, or break contact around the rocks.`); hurt(1); continue; }
    if (d <= 6){
      const dx = Math.sign(S.x - b.x), dy = Math.sign(S.y - b.y);
      const tries = Math.abs(S.x - b.x) >= Math.abs(S.y - b.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [mx, my] of tries){
        const nx = b.x + mx, ny = b.y + my;
        if (region().grid[ny]?.[nx] === '.' && !region().beasts.some(o => o !== b && o.x === nx && o.y === ny)){ b.x = nx; b.y = ny; break; }
      }
    }
  }
}
function settleQuest(){
  S.questDone = true; S.changed = true;
  for (let i = 1; i <= 9; i++) S.regions[i] ??= makeRegion(seed, i, quest);
  changePass(S.regions, seed);
  say(quest.done);
}
function end(won, text){ S.over = { won, text }; }

function render(){
  const r = region();
  const rows = r.grid.map((row, y) => row.map((c, x) => {
    if (x === S.x && y === S.y) return '@';
    const b = r.beasts.find(b => b.x === x && b.y === y);
    return b ? b.glyph : c;
  }).join(''));
  document.getElementById('map').textContent = rows.join('\n');
  const near = r.beasts.filter(b => Math.abs(b.x - S.x) + Math.abs(b.y - S.y) <= 4);
  document.getElementById('panel').innerHTML = `
    <h1>WHEN THE MOUNTAIN CALLS</h1>
    <div><b>Seed</b> ${seed} &nbsp; <b>Region</b> ${S.region}/9 ${NAMES[S.region - 1]} &nbsp; <b>Turn</b> ${S.turns}</div>
    <div><b>Pass map</b> (@ you, * summit quest, &lt; home, · visited):<br><span style="font-size:20px;letter-spacing:6px">${[1,2,3,4,5,6,7,8,9].map(i => (i === S.region ? '@' : i === 9 ? '*' : i === 1 ? '<' : S.visited.has(i) ? '·' : i) + (i % 3 === 0 ? '<br>' : '')).join('')}</span></div>
    <div><b>Quest:</b> ${quest.label} ${S.questDone ? '<span class="good">— settled; return home (&lt;)</span>' : ''}</div>
    <div><b>Clue:</b> crampons (g) bite ice (I); rope (r) crosses chasms (C). Full clue carved at Trailhead (?).</div>
    <div><b>Gear:</b> ${S.gear.length ? S.gear.join(', ') : 'none yet'} &nbsp; <b>HP</b> ${Math.max(0, S.hp)}/${S.maxHp} &nbsp; <b>Stones</b> ${S.stones}</div>
    ${near.length ? `<div class="warn"><b>Encounter:</b> beast ${Math.abs(near[0].x - S.x) + Math.abs(near[0].y - S.y)} steps away, ${near[0].hp} HP. Your choice: bump to strike (${damage()} dmg, it bites back), Space to throw a stone (2 dmg, safe, limited), step around rocks to break contact, or . to rest only if it cannot reach you.</div>` : ''}
    ${S.changed ? '<div class="warn"><b>The pass has changed:</b> avalanche rubble (A), meltwater (~) and fresh beasts (B) on the way back.</div>' : ''}
    ${S.over ? `<div class="${S.over.won ? 'good' : 'warn'}"><b>${S.over.won ? 'VICTORY' : 'DEATH'} — run over in ${S.turns} turns (seed ${seed}).</b> ${S.over.text} Press R for a new seeded run.</div>` : ''}
    <div id="log">${S.log.map(m => `<div>• ${m}</div>`).join('')}</div>
    <small>Arrows/WASD move &amp; bump-attack · Space throw stone · . wait/rest · R new run<br>
    Legend: @ you · b/B beast · # rock · T pine · ^ peak · ~ meltwater · + pass · I ice gate · C chasm gate · &lt; home<br>
    Credits: original ASCII art and code written for this entry; no external assets or libraries.</small>`;
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'r'){ location.search = '?seed=' + (1 + Math.floor(Math.random() * 99999)); return; }
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k]){ e.preventDefault(); move(...dirs[k]); }
  else if (k === ' '){ e.preventDefault(); throwStone(); }
  else if (k === '.') wait();
  render();
});

// Deterministic screenshot states (?shot=...), real game state, no compositing.
const shot = q.get('shot');
if (shot === 'play'){
  S.visited=new Set([1,2,4,5]); S.region = 5; S.x = 9; S.y = 7; S.gear = ['crampons', 'rope']; S.turns = 41; S.hp = 9;
  region().beasts = [{ x: 11, y: 7, hp: 3, glyph: 'b' }, { x: 16, y: 4, hp: 4, glyph: 'b' }];
  say('Frozen Tarn: a beast blocks the ice road east. Stone it safely, trade blows with crampons biting (+1 here), or circle the pines.');
} else if (shot === 'return'){
  S.gear = ['crampons', 'rope', 'ice axe']; S.turns = 96; S.hp = 7; settleQuest();
  S.visited=new Set([1,2,3,4,5,6,8,9]); S.region = 5; S.x = 13; S.y = 7;
  say('Coming back through the Frozen Tarn: avalanche rubble (A) and meltwater (~) where the trail was, and a fresh beast (B) watching.');
} else if (shot === 'end'){
  S.gear = ['crampons', 'rope', 'ice axe']; S.turns = 128; S.hp = 5; S.questDone = true; S.changed = true;
  S.visited=new Set([1,2,3,4,5,6,7,8,9]); S.region = 1; S.x = 2; S.y = 7;
  end(true, 'You came down changed, carrying proof. The village pretends it always believed in you.');
}
render();
