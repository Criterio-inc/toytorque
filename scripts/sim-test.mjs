// ---------------------------------------------------------------------------
// Körtest utan grafik: kör fysiken i Node och kontrollerar att bilarna beter
// sig rimligt. Kör med: npm test
// ---------------------------------------------------------------------------
import RAPIER from '@dimforge/rapier3d-compat';
import { createWorld, STEP, G, groups } from '../src/core/physics.js';
import { Vehicle } from '../src/vehicle/vehicle.js';
import { CARS, CAR_ORDER, CLASSES, toMph, carStats, carsInClass } from '../src/vehicle/carDefs.js';
import { buildLevel } from '../src/level/levelBuilder.js';
import { buildTrackData } from '../src/track/track.js';
import { kitchen } from '../src/level/kitchen.js';
import { vaningen } from '../src/level/vaningen.js';
import { saluhallen } from '../src/level/saluhallen.js';
import { ormen } from '../src/level/ormen.js';
import { granden } from '../src/level/granden.js';
import { verkstaden } from '../src/level/verkstaden.js';
import { varvet } from '../src/level/varvet.js';
import { framed } from '../src/level/roadside.js';
import { lagret } from '../src/level/lagret.js';
import { spokstaden } from '../src/level/spokstaden.js';
import { kryssaren } from '../src/level/kryssaren.js';
import { tradgarden } from '../src/level/tradgarden.js';
import { leksaksaffaren } from '../src/level/leksaksaffaren.js';
import { museet } from '../src/level/museet.js';
import { kvarteret } from '../src/level/kvarteret.js';
import { skejtparken } from '../src/level/skejtparken.js';
import { supermarket } from '../src/level/supermarket.js';
import { provbana } from '../src/level/provbana.js';
import { angen } from '../src/level/angen.js';
import { Race } from '../src/race/race.js';
import { PathFollower, AiDriver } from '../src/ai/pathFollower.js';
import { buildField } from '../src/race/field.js';
import { WeaponSystem } from '../src/weapons/weaponSystem.js';
import { StuntBonus, BONUS } from '../src/race/stuntBonus.js';
import { fitMap } from '../src/ui/minimap.js';
import { soon } from '../src/ui/menuSoon.js';
import { Rewind, REWIND } from '../src/race/rewind.js';
import { stuntarena, BUILD_STATS } from '../src/level/stuntarena.js';
import { StuntSession } from '../src/stunt/stunt.js';
import { EXAMPLES, fromPath } from '../src/editor/storage.js';
import { toLevel, validate } from '../src/editor/convert.js';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';

await RAPIER.init();

// Fast slump (datorförarnas genvägsval, vapen) så att en körning går att
// upprepa. reseed() före varje varvtest gör att `npm test <bil>` ger samma
// utfall som hela sviten.
let seed = 1;
const reseed = (str) => { seed = 2166136261; for (const ch of str) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0; };
Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
reseed('revolt');

// `npm test <bana>` kör alla bilar på den banan, `npm test <bil>` en bil på alla
// banor, `npm test <avsnitt>` ett avsnitt. `--varv <bana>` är arbetsprocessen som
// hela sviten startar för varvmatrisen, tre banor åt gången (se längst ner).
const varvLevel = process.argv[2] === '--varv' ? process.argv[3] : null;
const only = varvLevel ? '--varv' : process.argv[2];
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); };

// Banbyggarens exempelbanor som vanliga nivåer
const EDITOR_LEVELS = EXAMPLES.map((d) => toLevel(d));

// 0. Banbyggarens kontroll: trasiga slingor ska ge tydliga fel
if (!only) {
  const ok = EXAMPLES.every((d) => validate(d).length === 0);
  check('Bygg: exempel giltiga', ok, EXAMPLES.map((d) => `${d.name} ${validate(d).map((e) => e.msg).join('; ') || 'ok'}`).join(', '));
  const open = { ...EXAMPLES[0], cells: EXAMPLES[0].cells.filter(([i, j]) => !(i === 10 && j === 11)) };
  const e1 = validate(open);
  check('Bygg: öppen slinga', e1.some((e) => e.msg === 'Banan är inte sluten' && e.cells.some(([i, j]) => i === 10 && j === 10)), e1.map((e) => e.msg).join('; '));
  const e2 = validate({ ...EXAMPLES[0], cells: EXAMPLES[0].cells.filter((c) => c[2] !== 'start') });
  check('Bygg: saknar start', e2.some((e) => e.msg === 'Saknar startruta'), e2.map((e) => e.msg).join('; '));
  const e3 = validate({ name: 'x', cells: fromPath(4, 10, 0, 'S J F R FFFFFF R FFFFFF R FFFFFF R F') });
  check('Bygg: hopp utan ansats', e3.some((e) => e.msg.startsWith('Hoppet behöver en rak ansats')), e3.map((e) => e.msg).join('; '));
  let threw = false;
  try { toLevel(open); } catch { threw = true; }
  check('Bygg: ogiltig bana byggs ej', threw);
}

function flatWorld() {
  const world = createWorld(RAPIER);
  const b = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.5, 500).setTranslation(0, -0.5, 0).setCollisionGroups(groups(G.WORLD)), b);
  return world;
}
function run(world, car, seconds, ctrl) {
  const n = Math.round(seconds / STEP);
  let minUp = 1;
  for (let i = 0; i < n; i++) {
    const c = typeof ctrl === 'function' ? ctrl(i * STEP) : ctrl;
    car.update(STEP, c);
    world.step();
    car.snapshot();
    minUp = Math.min(minUp, car.upY);
  }
  return { minUp };
}

const ALL_LEVELS = [kitchen, vaningen, saluhallen, ormen, granden, verkstaden, varvet, lagret, spokstaden, kryssaren, tradgarden, leksaksaffaren, museet, kvarteret, supermarket, skejtparken];
// Kurs (gir) ur rotationen och glidvinkel ur farten, i markplanet
function headingOf(car) {
  const r = car.body.rotation();
  return Math.atan2(2 * (r.w * r.y + r.x * r.z), 1 - 2 * (r.y * r.y + r.x * r.x));
}
function betaOf(car) {
  const v = car.body.linvel(), h = headingOf(car);
  const fwd = v.x * Math.sin(h) + v.z * Math.cos(h), lat = v.x * Math.cos(h) - v.z * Math.sin(h);
  return Math.hypot(v.x, v.z) > 2 ? Math.abs(Math.atan2(lat, Math.abs(fwd))) : 0;
}
// Köregenskaper på plan mark. 'steer': toppfart, fullt utslag i 3 s och sedan
// tvära byten. 'wall': i nästan toppfart snett mot en lång vägg, ratten rak.
function handlingRun(def, kind, helper = 0, angle = 30) {
  const world = flatWorld();
  if (kind === 'wall') {
    const b = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.1, 0.3, 60).setTranslation(1.6, 0.3, 30).setCollisionGroups(groups(G.WORLD)), b);
  }
  const h0 = kind === 'wall' ? angle / 57.3 : 0;
  const car = new Vehicle(world, RAPIER, def, { x: 0, y: 0.15, z: 0, heading: h0 });
  car.helper = helper;
  car.autoFlip = false;
  run(world, car, 0.5, { throttle: 0, steer: 0 });
  let v0 = 0;
  if (kind === 'wall') {
    v0 = def.topSpeed * 0.9;
    car.body.setLinvel({ x: Math.sin(h0) * v0, y: 0, z: Math.cos(h0) * v0 }, true);
  } else run(world, car, def.accTime + 1.5, { throttle: 1, steer: 0 });
  let maxBeta = 0, maxYaw = 0, minUp = 1, maxTurn = 0;
  const secs = kind === 'wall' ? 2 : 6;
  for (let i = 0; i < Math.round(secs / STEP); i++) {
    const t = i * STEP;
    const steer = kind === 'wall' ? 0 : t < 3 ? 1 : Math.floor(t / 0.6) % 2 ? 1 : -1;
    car.update(STEP, { throttle: 1, steer });
    world.step(); car.snapshot();
    maxBeta = Math.max(maxBeta, betaOf(car));
    maxYaw = Math.max(maxYaw, Math.abs(car.body.angvel().y));
    minUp = Math.min(minUp, car.upY);
    const dh = headingOf(car) - h0;
    maxTurn = Math.max(maxTurn, Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh))));
  }
  const v = car.body.linvel();
  return { maxBeta, maxYaw, minUp, maxTurn, endBeta: betaOf(car), endUp: car.upY, v0, vEnd: Math.hypot(v.x, v.z) };
}

// En enda bana (npm test tradgarden): alla bilar tre varv på den
const LAP_LEVELS = [...ALL_LEVELS, provbana, angen];
const onlyLevel = LAP_LEVELS.find((l) => l.id === only);
if (onlyLevel) for (const r of await lapMatrix([onlyLevel])) check(r.name, r.ok, r.info);

// Rumsbanor: något fast ska stå intill vägen på båda sidor nästan hela varvet
// (level.framed), så att vägen aldrig går att ta fel på.
if (!varvLevel) for (const level of only ? [onlyLevel].filter(Boolean) : ALL_LEVELS) {
  if (!level.framed) continue;
  const world = createWorld(RAPIER), T = buildLevel({ world, RAPIER, level }).track; world.step();
  const f = framed(world, RAPIER, T);
  check(`Inramning ${level.name}`, f.share >= level.framed, `${(f.share * 100).toFixed(1)} % av vägkanten har något fast inom 1,5 m, minst ${level.framed * 100} %`);
}

// Arbetsprocess för varvmatrisen: några av bilarna på en bana, svaret som JSON
// till huvudprocessen. reseed per bil och bana gör att utfallet blir detsamma
// som i en enda process.
if (varvLevel) {
  const level = LAP_LEVELS.find((l) => l.id === varvLevel), ids = process.argv[4].split(',');
  const out = ids.map((id) => {
    const r = lapRun(CARS[id], id, level);
    return { name: `${CARS[id].name.padEnd(11)} ${level.name.padEnd(6)} 3 varv`, ok: r.ok, info: r.info };
  });
  console.log(JSON.stringify(out));
  process.exit(0);
}

for (const id of CAR_ORDER) {
  if (only && only !== id) continue;
  const def = CARS[id];
  const tag = def.name.padEnd(11);

  // 1. Vila: står stilla, upprätt, rimlig markfrigång
  {
    const world = flatWorld();
    const car = new Vehicle(world, RAPIER, def, { x: 0, y: 0.25, z: 0 });
    run(world, car, 2, { throttle: 0, steer: 0 });
    const p = car.position;
    const lv = car.body.linvel();
    const still = Math.hypot(lv.x, lv.y, lv.z) < 0.02;
    check(`${tag} vila`, still && car.upY > 0.99 && car.grounded === 4, `höjd ${p.y.toFixed(3)} m, hjul i mark ${car.grounded}`);
  }

  // 2. Acceleration och toppfart
  let topReached;
  {
    const world = flatWorld();
    const car = new Vehicle(world, RAPIER, def, { x: 0, y: 0.15, z: 0 });
    run(world, car, 0.5, { throttle: 0, steer: 0 });
    let t20 = null, t = 0;
    for (; t < def.accTime + 3; t += STEP) {
      car.update(STEP, { throttle: 1, steer: 0 }); world.step(); car.snapshot();
      if (t20 === null && car.mph >= 20) t20 = t;
    }
    topReached = car.speed;
    const frac = car.speed / def.topSpeed;
    check(`${tag} toppfart`, frac > 0.92 && frac < 1.02 && car.upY > 0.95,
      `${car.mph.toFixed(1)} mph av ${toMph(def.topSpeed).toFixed(1)}, 0–20 mph på ${t20?.toFixed(2)} s`);

    // 3. Inbromsning från toppfart
    const z0 = car.position.z;
    let stopT = 0;
    const r = run(world, car, 4, (tt) => { if (car.speed > 0.05) stopT = tt; return { throttle: -1, steer: 0 }; });
    const dist = Math.abs(car.position.z - z0);
    check(`${tag} broms`, stopT < 2.5 && r.minUp > 0.8, `stopp efter ${stopT.toFixed(2)} s`);
    void dist;
  }

  // 4. Full styrning i halvfart: ingen vältning
  {
    const world = flatWorld();
    const car = new Vehicle(world, RAPIER, def, { x: 0, y: 0.15, z: 0 });
    run(world, car, 2.0, { throttle: 1, steer: 0 });
    const r = run(world, car, 5, { throttle: 1, steer: 1 });
    check(`${tag} cirkel`, r.minUp > 0.5, `minsta upp-y ${r.minUp.toFixed(2)}, fart ${car.mph.toFixed(1)} mph`);
  }

  // 5. Slalom i toppfart
  {
    const world = flatWorld();
    const car = new Vehicle(world, RAPIER, def, { x: 0, y: 0.15, z: 0 });
    car.autoFlip = false;
    run(world, car, def.accTime + 1, { throttle: 1, steer: 0 });
    const r = run(world, car, 5, (t) => ({ throttle: 1, steer: Math.floor(t / 0.7) % 2 ? 1 : -1 }));
    check(`${tag} slalom`, r.minUp > 0.3, `minsta upp-y ${r.minUp.toFixed(2)}`);
  }

  // 6. Fall från 1 m landar på hjulen
  {
    const world = flatWorld();
    const car = new Vehicle(world, RAPIER, def, { x: 0, y: 1.0, z: 0 });
    run(world, car, 2, { throttle: 0, steer: 0 });
    check(`${tag} landning`, car.upY > 0.95 && car.grounded >= 3, `upp-y ${car.upY.toFixed(2)}`);
  }

  // 7. Upp och ner vänds automatiskt
  {
    const world = flatWorld();
    const car = new Vehicle(world, RAPIER, def, { x: 0, y: 0.3, z: 0 });
    car.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
    run(world, car, 4, { throttle: 0, steer: 0 });
    check(`${tag} självvändning`, car.upY > 0.95, `upp-y ${car.upY.toFixed(2)}`);
  }

  // 8. Varvkörning med banföljare. Hela sviten kör alla bilar på alla banor i
  // varvmatrisen längst ner (parallella processer); här körs bara den bil som
  // valts med `npm test <bil>`, plus banbyggarens exempel för två grundbilar.
  // Fram till 2026-11-28 körde hela sviten bara tre bilar på alla banor, och
  // tre regressioner från fysikändringen b41af6f slank igenom med grön svit.
  const lapLevels = only ? [...ALL_LEVELS] : [];
  if (id === 'rasket' || id === 'raketen') lapLevels.push(...EDITOR_LEVELS); // banbyggarens exempel
  for (const level of lapLevels) {
    const r = lapRun(def, id, level);
    check(`${tag} ${level.name.padEnd(6)} 3 varv`, r.ok, r.info);
  }
}

// Alla bilar på banorna i levels, fyra bilar per process och sex processer åt gången
// (högst hälften av datorns kärnor, så att den går att använda under tiden).
async function lapMatrix(levels) {
  const self = fileURLToPath(import.meta.url), jobs = [], done = [];
  for (const level of levels) for (let i = 0; i < CAR_ORDER.length; i += 4) jobs.push({ level, ids: CAR_ORDER.slice(i, i + 4), at: jobs.length });
  const run1 = ({ level, ids }) => new Promise((resolve) => {
    const p = spawn(process.execPath, [self, '--varv', level.id, ids.join(',')], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.on('close', (code) => {
      try { if (code === 0) return resolve(JSON.parse(out)); } catch { /* faller igenom till felet nedan */ }
      resolve([{ name: `Varvmatris ${level.name}`, ok: false, info: `arbetsprocessen för ${ids.join(', ')} slutade med kod ${code}` }]);
    });
  });
  const queue = [...jobs], n = Math.max(1, Math.min(6, Math.floor(cpus().length / 2)));
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) { const j = queue.shift(); done[j.at] = await run1(j); } }));
  return done.flat();
}

// Tre varv med banföljaren. ok = i mål utan att lämna världen, fastna eller hoppa bakåt.
function lapRun(def, id, level) {
  {
    reseed(`${id}:${level.name}`);
    const world = createWorld(RAPIER);
    const lvl = buildLevel({ world, RAPIER, level });
    const T = lvl.track;
    const g = T.gridSlot(0);
    const car = new Vehicle(world, RAPIER, def, { ...g, y: g.y + 0.15 });
    const race = new Race(T, { laps: 3, countdown: 0.01 });
    const racer = race.addRacer(car, { isPlayer: true });
    const ai = new PathFollower(T);
    let respawns = 0, flips = 0, t = 0, lastProg = -Infinity, progJump = 0, autoResets = 0, air = 0, maxAir = 0, maxY = 0;
    const limit = 240;
    for (; t < limit && race.state !== 'finished'; t += STEP) {
      const c = race.canDrive ? ai.controls(car, STEP) : { throttle: 0, steer: 0 };
      car.update(STEP, c);
      world.step();
      car.snapshot();
      race.update(STEP);
      if (car.upY < 0.2) flips++;
      air = car.grounded === 0 ? air + STEP : 0; maxAir = Math.max(maxAir, air); maxY = Math.max(maxY, car.position.y);
      // Sträckan längs banan får aldrig hoppa bakåt mer än lite (backa loss)
      if (!racer.finished) { progJump = Math.max(progJump, lastProg - racer.progress); lastProg = racer.progress; }
      const p = car.position;
      if (racer.stuckTime > 4) autoResets++;
      if (p.y < -2 || Math.abs(p.x) > lvl.half || Math.abs(p.z) > lvl.half || racer.stuckTime > 4) {
        if (racer.stuckTime <= 4) respawns++;
        const rp = race.respawnPose(racer);
        car.place({ ...rp, y: rp.y + 0.2 });
        race.resyncRacer(racer);
      }
    }
    const laps = racer.bestLap ? `bästa varv ${racer.bestLap.toFixed(2)} s, bana ${T.length.toFixed(0)} m` : `varv ${racer.lap}, cp ${racer.nextCp}`;
    return { ok: race.state === 'finished' && respawns === 0 && progJump < 3 && autoResets === 0, T, maxY, flips, info: `${laps}, luft ${maxAir.toFixed(2)} s, högst ${maxY.toFixed(2)} m, bakåthopp ${progJump.toFixed(2)} m, total ${race.time.toFixed(1)} s, ut ur världen ${respawns}, fast och återsatt ${autoResets}, steg upp-och-ner ${flips}` };
  }
}

// 8a. Topografi: höjdmotorn på provbanan (åtta med bro, kullar och 25°
// dosering) och målen för ombyggda banor (kör: npm test topografi)
if (!only || only === 'topografi') {
  const world = createWorld(RAPIER);
  const lvl = buildLevel({ world, RAPIER, level: provbana });
  const T = lvl.track, Gd = T.ground;
  world.step();
  // Marken: det man kör på är där grafiken säger
  let miss = 0, off = 0;
  for (let x = -40; x <= 40; x += 2.5) for (let z = -40; z <= 40; z += 2.5) {
    if (T.nearest(x, z).d2 < (T.roadHalf + 0.5) ** 2) continue; // vägen ligger ovanpå
    const hit = world.castRay(new RAPIER.Ray({ x, y: 30, z }, { x: 0, y: -1, z: 0 }), 60, true);
    if (!hit) miss++; else if (Math.abs(30 - hit.timeOfImpact - Gd.heightAt(x, z)) > 0.03) off++;
  }
  check('Topografi: marken går att köra på', miss === 0 && off === 0, `${miss} missar, ${off} fel höjd`);
  // Vägen följer marken: inget glapp mellan vägkant och mark utanför broarna
  let gap = 0;
  for (let i = 0; i < T.N; i++) {
    if (T.isBridge[i] || T.isGap[i]) continue;
    for (const side of [1, -1]) {
      const e = T.poseAt(i, side * (T.roadHalf + 0.1));
      gap = Math.max(gap, Math.abs(e.y - Gd.heightAt(e.x, e.z)));
    }
  }
  check('Topografi: vägkant möter marken', gap < 0.06, `största glapp ${gap.toFixed(3)} m`);
  // Korsningen: höjden avgör vilken vägbit man är på
  const iB = T.isBridge.findIndex((b, i) => b && T.isBridge[(i + 8) % T.N]);
  const bridgeY = Math.max(...T.pts.filter((_, i) => T.isBridge[i]).map((p) => p.y));
  const low = T.nearest(0, 0, -1, 40, Gd.heightAt(0, 0) + 0.1), high = T.nearest(0, 0, -1, 40, bridgeY + 0.1);
  const cpOk = T.checkpoints.every((cp) => !T.isBridge[cp.index] || Math.abs(T.pts[cp.index].x) > 5);
  check('Topografi: bro och korsning', T.crossings && iB >= 0 && !T.isBridge[low.index] && T.isBridge[high.index] && bridgeY - Gd.heightAt(0, 0) > 1.2 && cpOk,
    `bro ${bridgeY.toFixed(2)} m, under ${Gd.heightAt(0, 0).toFixed(2)} m, låg ${low.index}, hög ${high.index}, ${T.checkpoints.length} kontrollpunkter`);
  const maxBank = Math.max(...T.bank.map((b) => Math.abs(b))) * 180 / Math.PI;
  const ys = T.pts.map((p) => p.y);
  check('Topografi: provbanans höjd', maxBank > 24 && Math.max(...ys) - Math.min(...ys) > 2.5, `dosering ${maxBank.toFixed(0)}°, höjd ${Math.min(...ys).toFixed(2)}..${Math.max(...ys).toFixed(2)} m`);
  for (const id of ['rasket', 'glidaren', 'raketen']) {
    const r = lapRun(CARS[id], id, provbana);
    check(`Topografi: ${CARS[id].name} 3 varv på provbanan`, r.ok && r.flips < 60, r.info);
  }
}

// 8b. Bilarnas personligheter: egenskaperna ska skilja sig tydligt, både i
// hela garaget och inom varje klass (kör: npm test personlighet)
if (!only || only === 'personlighet') {
  const defs = CAR_ORDER.map((id) => CARS[id]);
  const range = (xs) => Math.max(...xs) - Math.min(...xs);
  const ratio = (xs) => Math.max(...xs) / Math.min(...xs);
  const grip = defs.map((d) => d.mu * d.cornering);
  const acc = defs.map((d) => d.accTime);
  const mass = defs.map((d) => d.mass);
  const keys = ['fart', 'acc', 'grepp', 'vikt', 'svar'];
  // Inom varje klass: minst tre av fem staplar ska spänna över minst 0,3, och
  // inga två bilar får ha nästan samma staplar
  const perClass = CLASSES.map((cls) => {
    const st = defs.filter((d) => d.cls === cls).map((d) => ({ name: d.name, s: carStats(d) }));
    const wide = keys.filter((k) => range(st.map((x) => x.s[k])) >= 0.3).length;
    let closest = Infinity, pair = '';
    for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
      const dist = Math.hypot(...keys.map((k) => st[i].s[k] - st[j].s[k]));
      if (dist < closest) { closest = dist; pair = `${st[i].name}/${st[j].name}`; }
    }
    return { cls, wide, closest, pair };
  });
  check('Personligheter', ratio(grip) > 2 && ratio(acc) > 2.5 && ratio(mass) > 4 && perClass.every((c) => c.wide >= 3 && c.closest > 0.25),
    `grepp μ·styvhet ${Math.min(...grip).toFixed(1)}–${Math.max(...grip).toFixed(1)}, 0–topp ${Math.min(...acc)}–${Math.max(...acc)} s, vikt ${Math.min(...mass)}–${Math.max(...mass)} kg; ${perClass.map((c) => `${c.cls} ${c.wide}/5 breda, närmast ${c.pair} ${c.closest.toFixed(2)}`).join(', ')}`);
}

// 8c. Nybörjarbilen: snurrar inte ens med fullt rattutslag i toppfart, och
// håller sig på banan bättre än de andra Rookie-bilarna men är långsammare
// än den snabbaste av dem (kör: npm test nallen)
if (!only || only === 'nallen') {
  const kid = CARS.nallen;
  // Fullt utslag i toppfart, sedan tvära byten åt andra hållet
  const spinTest = (def) => {
    const world = flatWorld();
    const car = new Vehicle(world, RAPIER, def, { x: 0, y: 0.15, z: 0 });
    run(world, car, def.accTime + 1.5, { throttle: 1, steer: 0 });
    let maxBeta = 0, maxYaw = 0, minUp = 1;
    const steps = Math.round(6 / STEP);
    for (let i = 0; i < steps; i++) {
      const t = i * STEP;
      car.update(STEP, { throttle: 1, steer: t < 3 ? 1 : Math.floor(t / 0.6) % 2 ? 1 : -1 });
      world.step(); car.snapshot();
      const v = car.body.linvel(), r = car.body.rotation();
      const h = Math.atan2(2 * (r.w * r.y + r.x * r.z), 1 - 2 * (r.y * r.y + r.x * r.x)); // gir
      const fwd = v.x * Math.sin(h) + v.z * Math.cos(h), lat = v.x * Math.cos(h) - v.z * Math.sin(h);
      if (Math.hypot(v.x, v.z) > 2) maxBeta = Math.max(maxBeta, Math.abs(Math.atan2(lat, Math.abs(fwd))));
      maxYaw = Math.max(maxYaw, Math.abs(car.body.angvel().y));
      minUp = Math.min(minUp, car.upY);
    }
    return { maxBeta, maxYaw, minUp, mph: car.mph };
  };
  const k = spinTest(kid);
  const ref = spinTest(CARS.kungen); // sladdglad jämförelse
  check('Nallen snurrar inte', k.maxBeta < 0.2 && k.maxYaw < 3 && k.minUp > 0.9 && k.mph > 15,
    `glidvinkel max ${(k.maxBeta * 57.3).toFixed(0)}°, gir max ${k.maxYaw.toFixed(2)} rad/s, fart efteråt ${k.mph.toFixed(1)} mph · Kungen för jämförelse ${(ref.maxBeta * 57.3).toFixed(0)}°, ${ref.maxYaw.toFixed(2)} rad/s`);

  // Två förare per Rookie-bil på två nivåer (utan genvägar): en skicklig
  // datorförare ger varvtiden, en "barnförare" (ratten bara helt ut eller
  // rakt, gasen i botten utom när det bromsas, lite sen reaktion) visar hur förlåtande
  // bilen är: antal snurrar, tid utanför vägen och återsättningar.
  const noShortcuts = (lv) => ({ ...lv, track: { ...lv.track, shortcuts: [] } });
  const lapRun = (def, level, child) => {
    const world = createWorld(RAPIER);
    const lvl = buildLevel({ world, RAPIER, level: noShortcuts(level) });
    const T = lvl.track;
    const g = T.gridSlot(0);
    const car = new Vehicle(world, RAPIER, def, { x: g.x, y: g.y + 0.15, z: g.z, heading: g.heading });
    const race = new Race(T, { laps: 2, countdown: 0.01 });
    const racer = race.addRacer(car, { isPlayer: true });
    const ai = new AiDriver(T, { skill: 0.95 });
    let t = 0, resets = 0, off = 0, steps = 0, idx = -1, spins = 0, sliding = false, c = { throttle: 0, steer: 0 }, next = 0;
    for (; t < 200 && race.state !== 'finished'; t += STEP) {
      const want = race.canDrive ? ai.controls(car, STEP) : { throttle: 0, steer: 0 };
      if (!child) c = want;
      else if (t >= next) {
        next = t + 0.05;
        c = { throttle: ai.reverseTime > 0 ? -1 : 1, steer: want.steer };
      }
      car.update(STEP, c);
      world.step(); car.snapshot(); race.update(STEP);
      const p = car.position, v = car.body.linvel(), r = car.body.rotation();
      const h = Math.atan2(2 * (r.w * r.y + r.x * r.z), 1 - 2 * (r.y * r.y + r.x * r.x));
      const fwd = v.x * Math.sin(h) + v.z * Math.cos(h), lat = v.x * Math.cos(h) - v.z * Math.sin(h);
      const slide = Math.hypot(v.x, v.z) > 2 && Math.abs(Math.atan2(lat, Math.abs(fwd))) > 0.5;
      if (slide && !sliding) spins++;
      sliding = slide;
      const n = T.nearest(p.x, p.z, idx, 40, p.y); idx = n.index;
      steps++;
      if (Math.abs(n.lateral) > T.roadHalf) off++;
      if (racer.stuckTime > 4 || p.y < -2 || Math.abs(p.x) > lvl.half || Math.abs(p.z) > lvl.half) {
        resets++;
        const rp = race.respawnPose(racer); car.place({ x: rp.x, y: rp.y + 0.2, z: rp.z, heading: rp.heading }); race.resyncRacer(racer); ai.reset();
      }
    }
    return { time: race.state === 'finished' ? race.time : Infinity, resets, off: off / steps, spins };
  };
  const sum = (rs, k) => rs.reduce((a, r) => a + r[k], 0);
  const res = carsInClass('Rookie').map((d) => {
    const pro = [lagret, spokstaden].map((lv) => lapRun(d, lv, false));
    const kidRuns = [lagret, spokstaden].map((lv) => lapRun(d, lv, true));
    return { name: d.name, id: d.id, time: sum(pro, 'time'), spins: sum(kidRuns, 'spins'), resets: sum(kidRuns, 'resets'), off: sum(kidRuns, 'off') / 2, kidTime: sum(kidRuns, 'time') };
  });
  const me = res.find((r) => r.id === 'nallen');
  const others = res.filter((r) => r.id !== 'nallen');
  const fastest = Math.min(...others.map((r) => r.time));
  check('Nallen nybörjarvänlig', me.time > fastest && me.time < fastest * 1.35 && me.spins < Math.min(...others.map((r) => r.spins)) && me.resets <= 8 && me.off <= Math.min(...others.map((r) => r.off)) + 0.01,
    res.map((r) => `${r.name} ${r.time.toFixed(1)} s, barnförare: snurr ${r.spins}, återsatt ${r.resets}, utanför ${(r.off * 100).toFixed(1)} %, ${r.kidTime.toFixed(1)} s`).join(' · '));
}

// 8d. Förlåtande bilar: Rookie-bilarna snurrar inte, en väggträff vänder
// inte bilen, och körhjälpen tämjer en sladdbil (kör: npm test stabilitet)
if (!only || only === 'stabilitet') {
  const deg = (r) => (r * 57.3).toFixed(0);
  for (const d of carsInClass('Rookie')) {
    const r = handlingRun(d, 'steer');
    check(`${d.name.padEnd(11)} stabil`, r.maxBeta < 0.3 && r.maxYaw < 3 && r.minUp > 0.9,
      `fullt utslag i toppfart: glidvinkel max ${deg(r.maxBeta)}°, gir max ${r.maxYaw.toFixed(2)} rad/s`);
  }
  // Snett in i en vägg: bilen ska glida av och bli parallell med väggen
  // (kursändring ungefär lika med anfallsvinkeln), inte snurra runt.
  // Rookie-bilarna utan körhjälp, de vassare bilarna med standardläget Normal.
  for (const id of ['rasket', 'nallen', 'bjassen', 'kanelbullen', 'smulan', 'glidaren', 'kungen', 'tjuren']) {
    const help = CARS[id].cls === 'Rookie' ? 0 : 0.4;
    const a = handlingRun(CARS[id], 'wall', help, 30), b = handlingRun(CARS[id], 'wall', help, 45);
    check(`${CARS[id].name.padEnd(11)} väggträff`, a.maxTurn < 0.785 && b.maxTurn < 1.05 && a.endBeta < 0.6 && b.endBeta < 0.6 && Math.min(a.minUp, b.minUp) > 0.5 && a.endUp > 0.95 && b.endUp > 0.95,
      `${help ? 'körhjälp Normal, ' : ''}i ${a.v0.toFixed(1)} m/s: 30° in ger kursändring ${deg(a.maxTurn)}°, 45° in ger ${deg(b.maxTurn)}°, fart efteråt ${b.vEnd.toFixed(1)} m/s`);
  }
  for (const id of ['glidaren', 'kungen']) {
    const off = handlingRun(CARS[id], 'steer', 0);
    const on = handlingRun(CARS[id], 'steer', 1);
    check(`${CARS[id].name.padEnd(11)} körhjälp`, on.maxBeta < off.maxBeta * 0.8 && on.maxBeta < 0.25,
      `glidvinkel max Av ${deg(off.maxBeta)}° → Mycket ${deg(on.maxBeta)}°, gir max ${off.maxYaw.toFixed(2)} → ${on.maxYaw.toFixed(2)} rad/s`);
  }
}

// 9. Fullt fält: 8 datorförare på varje nivå ska alla gå i mål utan kaos
const FIELD_LEVELS = [kitchen, vaningen, saluhallen, ormen, granden, verkstaden, varvet, lagret, spokstaden, kryssaren, tradgarden, leksaksaffaren, museet, kvarteret, supermarket, skejtparken, ...EDITOR_LEVELS, provbana];
let fieldResets = 0, fieldRuns = 0;
for (const level of FIELD_LEVELS) {
  if (only && only !== 'falt' && only !== level.id && !(only === 'topografi' && level === provbana)) continue; // kör: npm test falt
  const world = createWorld(RAPIER);
  const lvl = buildLevel({ world, RAPIER, level });
  const T = lvl.track;
  const race = new Race(T, { laps: 3, countdown: 0.01 });
  const field = [...buildField(CARS.rasket, 7), { name: 'Spelaren', def: CARS.rasket, skill: 0.95, lane: 0, topMul: 1 }];
  const cars = field.map((f, slot) => {
    const g = T.gridSlot(slot);
    const v = new Vehicle(world, RAPIER, f.def, { ...g, y: g.y + 0.2 });
    v.mods.topMul = f.topMul;
    return { v, ai: new AiDriver(T, { skill: f.skill, lane: f.lane }), racer: race.addRacer(v, { name: f.name, isPlayer: false }) };
  });
  const vehicles = cars.map((c) => c.v);
  let resets = 0, t = 0, upside = 0, overtakes = 0;
  const resetBy = {}, resetAt = [];
  let lastOrder = cars.map((c) => c.racer.position).join();
  for (; t < 200 && !cars.every((c) => c.racer.finished); t += STEP) {
    for (const c of cars) c.v.update(STEP, race.canDrive ? c.ai.controls(c.v, STEP, vehicles) : { throttle: 0, steer: 0 });
    world.step();
    for (const c of cars) { c.v.snapshot(); if (c.v.upY < 0.2) upside++; }
    race.update(STEP);
    const order = cars.map((c) => c.racer.position).join();
    if (order !== lastOrder) { overtakes++; lastOrder = order; }
    for (const c of cars) {
      const p = c.v.position;
      if (p.y < -2 || Math.abs(p.x) > lvl.half || Math.abs(p.z) > lvl.half || c.racer.stuckTime > 4 || c.racer.fell) {
        resets++;
        const k = c.v.def.id.replace(/-\d+$/, '');
        resetBy[k] = (resetBy[k] || 0) + 1; resetAt.push(`${p.x.toFixed(0)},${p.z.toFixed(0)}${c.racer.fell ? ' i glappet' : ''}`);
        const rp = race.respawnPose(c.racer);
        c.v.place({ ...rp, y: rp.y + 0.2 });
        race.resyncRacer(c.racer);
        c.ai.reset();
      }
    }
  }
  const done = cars.filter((c) => c.racer.finished).length;
  const times = race.finishOrder.map((r) => r.finishTime);
  const spread = times.length > 1 ? times[times.length - 1] - times[0] : 0;
  fieldResets += resets; fieldRuns++;
  check(`Fält 8 bilar ${level.name}`, done === 8 && resets <= 10 && upside < 120 * 8,
    `i mål ${done}/8, vinnare ${race.finishOrder[0]?.name} ${times[0]?.toFixed(1)} s, spridning ${spread.toFixed(1)} s, placeringsbyten ${overtakes}, återsättningar ${resets}${resets ? ` (${Object.entries(resetBy).map(([k, n]) => `${k} ${n}`).join(', ')}; vid ${[...new Set(resetAt)].join(' | ')})` : ''}, bilsteg upp-och-ner ${upside}`);
}

// 9b. Spärr mot försämring. Målet är noll återsättningar i ett fullt fält, som i spelet. Läget
// 2026-12-10 är 20 på tretton banor i hela sviten (29 före rättningen av datorförarnas regel
// för att köra bredvid vägen, F-116). Summan får inte växa: den som gör datorförarna sämre på
// en bana ska märka det här, även om banan håller sig under tio.
if (fieldRuns === FIELD_LEVELS.length) {
  check('Fält: återsättningar totalt', fieldResets <= 26, `${fieldResets} på ${fieldRuns} banor (spärr 26, mål 0)`);
}

// 10. Vapenkaos: 8 datorförare med vapen ska fortfarande gå i mål
for (const level of [lagret, spokstaden]) {
  if (only) break;
  const world = createWorld(RAPIER);
  const lvl = buildLevel({ world, RAPIER, level });
  const T = lvl.track;
  const race = new Race(T, { laps: 3, countdown: 0.01 });
  const field = buildField(CARS.rasket, 8 - 1, 'normal');
  field.push({ name: 'Extra', def: CARS.rasket, skill: 0.9, lane: 0, topMul: 1 });
  const cars = field.map((f, slot) => {
    const g = T.gridSlot(slot);
    const v = new Vehicle(world, RAPIER, f.def, { ...g, y: g.y + 0.2 });
    v.baseTopMul = f.topMul;
    return { vehicle: v, ai: new AiDriver(T, { skill: f.skill, lane: f.lane }), racer: race.addRacer(v, { name: f.name }) };
  });
  const weapons = new WeaponSystem({ world, RAPIER, track: T, race, cars });
  const vehicles = cars.map((c) => c.vehicle);
  const fired = {};
  let resets = 0, t = 0, bad = 0;
  for (; t < 360 && !cars.every((c) => c.racer.finished); t += STEP) {
    weapons.update(STEP);
    for (const c of cars) c.vehicle.update(STEP, race.canDrive ? c.ai.controls(c.vehicle, STEP, vehicles) : { throttle: 0, steer: 0 });
    world.step();
    for (const c of cars) {
      c.vehicle.snapshot();
      if (c.racer.lastFired) { fired[c.racer.lastFired] = (fired[c.racer.lastFired] || 0) + 1; c.racer.lastFired = null; }
      const p = c.vehicle.position;
      if (!Number.isFinite(p.x + p.y + p.z)) bad++;
    }
    race.update(STEP);
    for (const c of cars) {
      const p = c.vehicle.position;
      if (p.y < -2 || Math.abs(p.x) > lvl.half || Math.abs(p.z) > lvl.half || c.racer.stuckTime > 4 || c.racer.fell) {
        resets++;
        const rp = race.respawnPose(c.racer);
        c.vehicle.place({ ...rp, y: rp.y + 0.2 });
        race.resyncRacer(c.racer);
        c.ai.reset();
      }
    }
  }
  const done = cars.filter((c) => c.racer.finished).length;
  const shots = Object.values(fired).reduce((a, b) => a + b, 0);
  check(`Vapenkaos ${level.name}`, done === 8 && bad === 0 && shots > 15,
    `i mål ${done}/8 på ${t.toFixed(0)} s, skott ${shots} (${Object.entries(fired).map(([k, n]) => `${k} ${n}`).join(', ')}), återsättningar ${resets}`);
}

// 10b. Varje vapen avfyras utan grafik (scene = null) och med en attrapp-scen
// där effekterna körs (render) utan webbläsare (kör: npm test vapen)
if (!only || only === 'vapen') {
  const THREE = await import('three');
  const { WEAPONS, TUNE } = await import('../src/weapons/defs.js');
  // Attrapp för canvas (effekternas texturer ritas i en 2D-canvas)
  const noop = () => ctx2d;
  const ctx2d = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : noop), set: () => true });
  const hadDoc = 'document' in globalThis;
  if (!hadDoc) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
  for (const withScene of [false, true]) {
    const world = createWorld(RAPIER);
    const lvl = buildLevel({ world, RAPIER, level: lagret });
    const T = lvl.track;
    const race = new Race(T, { laps: 3, countdown: 0.01 });
    const cars = [0, 1, 2, 3].map((slot) => {
      const g = T.gridSlot(slot);
      const v = new Vehicle(world, RAPIER, CARS.rasket, { x: g.x, y: g.y + 0.2, z: g.z, heading: g.heading });
      return { vehicle: v, ai: null, racer: race.addRacer(v, { name: `B${slot}` }) };
    });
    const scene = withScene ? new THREE.Scene() : null;
    const evs = {};
    const events = { emit: (n) => { evs[n] = (evs[n] || 0) + 1; } };
    const weapons = new WeaponSystem({ scene, world, RAPIER, track: T, race, cars, events });
    let err = null, fired = 0;
    const steps = (n) => {
      for (let i = 0; i < n; i++) {
        weapons.update(STEP);
        for (const c of cars) c.vehicle.update(STEP, { throttle: 0.6, steer: 0 });
        world.step();
        for (const c of cars) c.vehicle.snapshot();
        race.update(STEP);
        if (scene && i % 2 === 0) weapons.render(STEP * 2);
      }
    };
    try {
      steps(30);
      for (const id of Object.keys(WEAPONS)) {
        const c = cars[fired % 2]; // de två första skjuter, de andra är mål framför/bakom
        c.racer.weaponCooldown = 0;
        if (WEAPONS[id].onPickup) { c.racer.bomb = 0.5; steps(60); fired++; continue; }
        c.racer.weapon = { id, shots: 1 };
        if (weapons.fire(c)) fired++;
        steps(40);
      }
      // Bomben smittar vid kontakt och smäller; lågt grafikläge glesar ut
      weapons.lowFx = true;
      cars[2].racer.bomb = TUNE.bomb.fuse;
      steps(30);
      steps(Math.ceil(TUNE.bomb.fuse / STEP));
      for (const c of cars) if (!Number.isFinite(c.vehicle.position.x + c.vehicle.position.y + c.vehicle.position.z)) throw new Error('NaN-position');
    } catch (e) { err = e; }
    const draws = scene ? weapons.fx.drawCalls : 0;
    check(`Vapen ${withScene ? 'med effekter' : 'utan grafik'}`, !err && fired === Object.keys(WEAPONS).length && evs.explode > 0,
      err ? String(err.stack || err).split('\n').slice(0, 3).join(' | ') : `avfyrade ${fired}/${Object.keys(WEAPONS).length}, händelser ${Object.entries(evs).map(([k, n]) => `${k} ${n}`).join(', ')}${scene ? `, effektanrop ${draws}` : ''}`);
  }
  if (!hadDoc) delete globalThis.document;
}

// 11. Genväg: en datorförare som alltid tar nivåns genväg ska gå i mål
// snabbare än utan genvägen, utan att missa checkpoints eller fastna
for (const level of [lagret, spokstaden, kryssaren, leksaksaffaren, museet]) {
  if (only) break;
  const own = level.track.shortcuts || [];
  const without = { ...level, track: { ...level.track, shortcuts: [] } };
  const withSc = { ...level, track: { ...level.track, shortcuts: own.map((sc) => ({ ...sc, ai: 1 })) } };
  const times = [];
  for (const lv of [without, withSc]) {
    const world = createWorld(RAPIER);
    const lvl = buildLevel({ world, RAPIER, level: lv });
    const T = lvl.track;
    const race = new Race(T, { laps: 2, countdown: 0.01 });
    const g = T.gridSlot(0);
    const car = new Vehicle(world, RAPIER, CARS.raketen, { ...g, y: g.y + 0.2 });
    const racer = race.addRacer(car, { isPlayer: true });
    const ai = new AiDriver(T, { skill: 0.95 });
    let t = 0, took = 0, resets = 0;
    for (; t < 120 && race.state !== 'finished'; t += STEP) {
      const had = !!ai.sc;
      car.update(STEP, race.canDrive ? ai.controls(car, STEP) : { throttle: 0, steer: 0 });
      if (!had && ai.sc) took++;
      world.step(); car.snapshot(); race.update(STEP);
      if (racer.stuckTime > 4 || car.position.y < -2) { resets++; const rp = race.respawnPose(racer); car.place({ ...rp, y: rp.y + 0.2 }); race.resyncRacer(racer); ai.reset(); }
    }
    times.push({ done: race.state === 'finished', time: race.time, took, resets, cps: T.checkpoints.length, n: T.shortcuts.length });
  }
  const [a, b] = times;
  check(`Genväg ${level.name}`, b.done && b.took >= 2 && b.time < a.time && b.n === own.length && own.length >= 1 && b.resets === 0,
    `utan ${a.time.toFixed(1)} s, med genväg ${b.time.toFixed(1)} s, tog genvägen ${b.took} ggr, återsatt ${b.resets}, checkpoints ${a.cps}→${b.cps}`);
}

// 11b. Nivåernas egna genvägar: en datorförare som alltid tar en viss genväg
// ska gå i mål snabbare än när ingen tar någon genväg (kör: npm test genvag)
if (!only || only === 'genvag') {
  const withChance = (level, k) => ({
    ...level,
    track: { ...level.track, shortcuts: (level.track.shortcuts || []).map((sc, j) => ({ ...sc, ai: j === k ? 1 : 0 })) },
  });
  const runSc = (level, skill = 0.95) => {
    const world = createWorld(RAPIER);
    const lvl = buildLevel({ world, RAPIER, level });
    const T = lvl.track;
    const race = new Race(T, { laps: 2, countdown: 0.01 });
    const g = T.gridSlot(0);
    const car = new Vehicle(world, RAPIER, CARS.raketen, { ...g, y: g.y + 0.2 });
    const racer = race.addRacer(car, { isPlayer: true });
    const ai = new AiDriver(T, { skill });
    let t = 0, took = 0, resets = 0;
    for (; t < 150 && race.state !== 'finished'; t += STEP) {
      const had = !!ai.sc;
      car.update(STEP, race.canDrive ? ai.controls(car, STEP) : { throttle: 0, steer: 0 });
      if (!had && ai.sc) took++;
      world.step(); car.snapshot(); race.update(STEP);
      const p = car.position;
      if (racer.stuckTime > 4 || p.y < -2 || Math.abs(p.x) > lvl.half || Math.abs(p.z) > lvl.half) { resets++; const rp = race.respawnPose(racer); car.place({ ...rp, y: rp.y + 0.2 }); race.resyncRacer(racer); ai.reset(); }
    }
    return { done: race.state === 'finished', time: race.time, took, resets, cps: T.checkpoints.length };
  };
  // Tre förare med lite olika skicklighet och medianen av deras tider. En enda körning slog
  // om av minsta ändring i bandatan (garagegenvägen på Kvarteret har tre sekunders marginal
  // nerför en brant backe), och ett test som slår om av slumpen litar ingen på.
  const SKILLS = [0.93, 0.95, 0.97];
  const median = (rs) => [...rs].sort((a, b) => a.time - b.time)[1];
  const runs = (level) => SKILLS.map((sk) => runSc(level, sk));
  for (const [level, names] of [[kvarteret, ['grusgången', 'garaget']], [supermarket, ['hyllorna']], [lagret, ['facket']]]) {
    const bases = runs(withChance(level, -1)), base = median(bases);
    names.forEach((name, k) => {
      const rs = runs(withChance(level, k)), r = median(rs);
      const resets = rs.reduce((a, x) => a + x.resets, 0);
      check(`Genväg ${level.name} ${name}`, bases.every((x) => x.done) && rs.every((x) => x.done && x.took >= 2) && r.time < base.time && resets <= 1,
        `median av tre: utan ${base.time.toFixed(1)} s, med genväg ${r.time.toFixed(1)} s (${rs.map((x) => x.time.toFixed(1)).join(', ')}), återsättningar ${resets}, checkpoints ${r.cps}`);
    });
  }
}

// 12. Stuntarenan: bygg fysiken, kör fullgas över hindren från startpunkterna
// och kontrollera att alla 20 stjärnor går att nå.
if (!only || only === 'stunt') {
  const S = stuntarena.stunt;
  const half = stuntarena.floor.size / 2;
  // Fullgas rakt fram från en startpunkt (eller med styrfunktion). Returnerar
  // tagna stjärnor och om bilen höll sig hel och kvar i världen.
  const stuntRun = (spawn, carId, secs, steerFn = null, thr = 1) => {
    const world = createWorld(RAPIER);
    buildLevel({ world, RAPIER, level: stuntarena });
    const sp = S.spawns[spawn];
    const car = new Vehicle(world, RAPIER, CARS[carId], { x: sp.x, y: 0.2, z: sp.z, heading: sp.heading });
    const ss = new StuntSession({ level: stuntarena, persist: false });
    let bad = 0, out = 0, maxY = 0;
    for (let t = 0; t < secs; t += STEP) {
      car.update(STEP, { throttle: thr, steer: steerFn ? steerFn(car) : 0 });
      world.step();
      car.snapshot();
      ss.step(STEP, car);
      const p = car.position, v = car.body.linvel();
      if (!Number.isFinite(p.x + p.y + p.z + v.x + v.y + v.z)) { bad++; break; }
      if (p.y < -2 || Math.abs(p.x) > half || Math.abs(p.z) > half || Math.hypot(v.x, v.y, v.z) > 40) out++;
      maxY = Math.max(maxY, p.y);
    }
    return { got: ss.stars.filter((s) => s.got).map((s) => s.index), bad, out, maxY };
  };
  // Följ en cirkel moturs (spiralrampen runt tornet)
  const circle = (cx, cz, rr) => (car) => {
    const q = car.position, dx = q.x - cx, dz = q.z - cz, r = Math.hypot(dx, dz);
    if (r > rr + 3) return 0;
    const a = Math.atan2(dz, dx);
    const tx = -Math.sin(a) - (dx / r) * (r - rr) * 0.6, tz = Math.cos(a) - (dz / r) * (r - rr) * 0.6;
    const want = Math.atan2(tx, tz), h = car.heading();
    return Math.max(-1, Math.min(1, Math.atan2(Math.sin(want - h), Math.cos(want - h)) * 3));
  };
  {
    const world = createWorld(RAPIER);
    buildLevel({ world, RAPIER, level: stuntarena });
    check('Stuntarenan bygge', BUILD_STATS.failed === 0 && S.stars.length === 20 && S.spawns.length >= 4,
      `${BUILD_STATS.colliders} hinderdelar, ${BUILD_STATS.failed} misslyckade skal, ${S.stars.length} stjärnor, ${S.spawns.length} startpunkter`);
  }
  const runs = [
    { name: 'mitten → huvudhoppet → quarter pipe', spawn: 0, secs: 8, want: [0, 13, 15] },
    { name: 'stora hoppet', spawn: 1, secs: 6, want: [12] },
    { name: 'loopen', spawn: 2, secs: 7, want: [16] },
    { name: 'under bron → storkickern', spawn: 3, secs: 7, want: [1, 14] },
    { name: 'östra kickern', spawn: 5, secs: 6, want: [19] },
    { name: 'skålens vägg', spawn: 6, secs: 5, want: [3, 17] },
    { name: 'halfpipen', spawn: 7, secs: 6, want: [18] },
    { name: 'quarter pipen', spawn: 10, secs: 6, want: [15] },
    { name: 'tornets spiralramp', spawn: 8, secs: 12, want: [10], steer: circle(26, 22, 4.5), thr: 0.5 }, // lugn gas: Rookie-bilen styr bara till greppgränsen
  ];
  const collected = new Set();
  for (const r of runs) {
    const a = stuntRun(r.spawn, 'rasket', r.secs, r.steer, r.thr);
    a.got.forEach((i) => collected.add(i));
    const missing = r.want.filter((i) => !a.got.includes(i));
    // En snabb bil på samma sträcka: får inte explodera eller lämna världen
    const b = stuntRun(r.spawn, 'raketen', r.secs, r.steer, r.thr);
    check(`Stunt ${r.name}`, a.bad === 0 && a.out === 0 && b.bad === 0 && b.out === 0 && missing.length === 0,
      `stjärnor ${a.got.join(',') || '-'}${missing.length ? ` (saknas ${missing.join(',')})` : ''}, högst ${a.maxY.toFixed(2)} m · Raketen ${b.got.length} st, högst ${b.maxY.toFixed(2)} m${a.bad + b.bad ? ', NaN!' : ''}${a.out + b.out ? `, utanför ${a.out + b.out} steg` : ''}`);
  }
  // Alla stjärnor: inte inne i något hinder, inom räckhåll i höjd, och antingen
  // vilande på en yta (golv/däck) eller tagna av någon av körningarna ovan.
  {
    const world = createWorld(RAPIER);
    buildLevel({ world, RAPIER, level: stuntarena });
    world.step();
    const ball = new RAPIER.Ball(0.2);
    const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    const bad = [];
    S.stars.forEach((s, i) => {
      let inside = false;
      world.intersectionsWithShape({ x: s.x, y: s.y, z: s.z }, { x: 0, y: 0, z: 0, w: 1 }, ball, () => { inside = true; return false; }, undefined, groups(G.WORLD, G.WORLD));
      ray.origin = { x: s.x, y: s.y, z: s.z };
      const hit = world.castRay(ray, 20, true, undefined, groups(G.WORLD, G.WORLD));
      const above = hit ? hit.timeOfImpact : Infinity;
      const onSurface = (s.reach === 'floor' || s.reach === 'deck') && above < 0.6;
      const reached = onSurface || collected.has(i);
      if (inside || s.y > S.maxDeck + 1 || !reached) bad.push(`${i}${inside ? ' inne i hinder' : ''}${s.y > S.maxDeck + 1 ? ' för högt' : ''}${!reached ? ' ej nådd' : ''}`);
    });
    const kinds = ['floor', 'deck', 'air', 'wall'].map((k) => `${k} ${S.stars.filter((s) => s.reach === k).length}`).join(', ');
    check('Stunt alla 20 stjärnor', bad.length === 0, bad.length ? bad.join('; ') : `${kinds}; ${collected.size} tagna i körningarna`);
  }
}

// 13. Doserade kurvor: vägytans lutning stämmer med specen, en doserad kurva
// går fortare än samma kurva plan, och varje nivå har dosering och höjdskillnad
if (!only || only === 'dosering') {
  const bankLevel = (deg) => ({
    id: 'dosering', name: 'Dosering', floor: { size: 90 }, walls: { height: 1 }, statics: [], props: [],
    track: {
      scale: 1, roadHalf: 1.6, spacing: 0.6, start: { x: 0, z: -14 },
      corners: [{ x: -22, z: -14, r: 7 }, { x: 22, z: -14, r: 7 }, { x: 22, z: 14, r: 7 }, { x: -22, z: 14, r: 7 }],
      bank: deg ? [[-22, -14], [22, -14], [22, 14], [-22, 14]].map((at) => ({ at, deg })) : [],
    },
  });
  {
    const world = createWorld(RAPIER);
    const T = buildLevel({ world, RAPIER, level: bankLevel(15) }).track;
    world.step();
    const i = T.nearest(22, 14).index, p = T.pts[i];
    const hit = world.castRayAndGetNormal(new RAPIER.Ray({ x: p.x, y: 5, z: p.z }, { x: 0, y: -1, z: 0 }), 10, true, undefined, groups(G.WORLD, G.WORLD));
    const tilt = hit ? (Math.acos(Math.min(1, Math.abs(hit.normal.y))) * 180) / Math.PI : NaN;
    // Normalen ska luta in mot kurvans mitt (ytterkanten högst); mitten ligger mot origo
    const inward = hit ? hit.normal.x * -p.x + hit.normal.z * -p.z > 0 : false;
    const pose = T.poseAt(i, 0);
    const lowEdge = Math.min(T.surfaceY(i, T.roadHalf), T.surfaceY(i, -T.roadHalf));
    check('Dosering geometri', Math.abs(tilt - 15) < 0.5 && inward && Math.abs((pose.roll * 180) / Math.PI) > 14.5 && lowEdge >= 0,
      `lutning ${tilt.toFixed(2)}° (spec 15°), ${inward ? 'inåt' : 'UTÅT'}, roll ${((pose.roll * 180) / Math.PI).toFixed(1)}°, låga kanten ${lowEdge.toFixed(2)} m`);
  }
  const lapBank = (deg) => {
    const world = createWorld(RAPIER);
    const T = buildLevel({ world, RAPIER, level: bankLevel(deg) }).track;
    const g = T.gridSlot(1);
    const car = new Vehicle(world, RAPIER, CARS.raketen, { ...g, y: g.y + 0.15 });
    const race = new Race(T, { laps: 3, countdown: 0.01 });
    const racer = race.addRacer(car, { isPlayer: true });
    const ai = new AiDriver(T, { skill: 0.95 });
    let resets = 0;
    for (let t = 0; t < 90 && race.state !== 'finished'; t += STEP) {
      car.update(STEP, race.canDrive ? ai.controls(car, STEP) : { throttle: 0, steer: 0 });
      world.step(); car.snapshot(); race.update(STEP);
      if (racer.stuckTime > 4 || car.position.y < -2) { resets++; const rp = race.respawnPose(racer); car.place({ ...rp, y: rp.y + 0.2 }); race.resyncRacer(racer); ai.reset(); }
    }
    return { best: racer.bestLap ?? Infinity, resets, v: T.lineSpeed[T.nearest(22, 14).index] };
  };
  const flat = lapBank(0), banked = lapBank(15);
  check('Dosering snabbare', banked.best < flat.best && banked.resets === 0 && flat.resets === 0,
    `Raketen bästa varv plan ${flat.best.toFixed(2)} s, doserad 15° ${banked.best.toFixed(2)} s, kurvfart i profilen ${flat.v.toFixed(1)} → ${banked.v.toFixed(1)} m/s`);
  // Nivåerna: minst en doserad kurva och verklig höjdskillnad
  const info = ALL_LEVELS.map((level) => {
    const T = buildTrackData(level.track);
    let maxBank = 0, lo = Infinity, hi = -Infinity;
    for (let i = 0; i < T.N; i++) { maxBank = Math.max(maxBank, Math.abs(T.bank[i])); lo = Math.min(lo, T.pts[i].y); hi = Math.max(hi, T.pts[i].y); }
    return { name: level.name, deg: (maxBank * 180) / Math.PI, rise: hi - lo };
  });
  check('Nivåer: dosering och höjd', info.every((r) => r.deg >= 10 && r.deg <= 25.01 && r.rise >= 0.5), info.map((r) => `${r.name} ${r.deg.toFixed(0)}°/${r.rise.toFixed(2)} m`).join(', '));
}

// 14. Trappan mellan våningarna: en långsam bil som kryper över kanten
// (Museet och Leksaksaffären) ska landa på trappan och rulla ner utan att
// fastna eller räknas som nedramlad
if (!only || only === 'trappa') {
  for (const level of [museet, leksaksaffaren]) {
    for (const crawl of [1.5, 3]) {
      const world = createWorld(RAPIER);
      const T = buildLevel({ world, RAPIER, level }).track;
      // Kanten: första glappet som ligger högt upp (övervåningen)
      let g = -1;
      for (let i = 1; i < T.N && g < 0; i++) if (T.isGap[i] && !T.isGap[i - 1] && T.pts[i].y > 1) g = i;
      let foot = g;
      while (T.pts[foot % T.N].y > 0.002) foot++;
      const start = T.poseAt(g - Math.round(3 / T.spacing), 0);
      const car = new Vehicle(world, RAPIER, CARS.rasket, { ...start, y: start.y + 0.15 });
      const ai = new AiDriver(T, { skill: 0.9 });
      let fell = false, minUp = 1, idx = start.index;
      for (let t = 0; t < 10; t += STEP) {
        const c = ai.controls(car, STEP);
        c.throttle = car.speed < crawl ? Math.min(1, c.throttle) : car.speed > crawl + 0.5 ? -0.3 : 0;
        car.update(STEP, c); world.step(); car.snapshot();
        const p = car.position;
        idx = T.nearest(p.x, p.z, idx, 40, p.y).index;
        if (p.y < T.pts[idx].y - 0.3) fell = true;
        minUp = Math.min(minUp, car.upY);
        if (((idx - foot + T.N) % T.N) < T.N / 2 && ((idx - foot + T.N) % T.N) > 3) break;
      }
      const past = ((idx - foot + T.N) % T.N) < T.N / 2;
      check(`Trappa ${level.name} ${crawl} m/s`, past && !fell && minUp > 0.5,
        `kant vid ${T.pts[g].x.toFixed(1)},${T.pts[g].z.toFixed(1)} (${T.pts[g].y.toFixed(2)} m), ${past ? 'nere på golvet' : 'kom inte ner'}, minsta upp-y ${minUp.toFixed(2)}${fell ? ', föll under vägen' : ''}`);
    }
  }
}

// 11c. Stuntbonus: luft och sladd fyller turbomätaren, turbon bränns (kör: npm test turbo)
if (!only || only === 'turbo') {
  // Regler med en låtsasbil: inga fysiksteg, bara läget bilen rapporterar
  const fake = () => {
    const v = { grounded: 4, currQuat: { x: 0, y: 0, z: 0, w: 1 }, lv: { x: 0, y: 0, z: 6 }, def: { topSpeed: 10 } };
    v.body = { linvel: () => v.lv };
    return { vehicle: v, racer: { finished: false, trackIndex: 0 } };
  };
  const got = [];
  const ev = { emit: (n, d) => got.push(n === 'stunt' ? d.label : n) };
  const c = fake();
  const sb = new StuntBonus({ cars: [c], race: { running: true }, events: ev });
  const tick = (sec) => { for (let t = 0; t < sec; t += STEP) sb.step(STEP); };
  c.vehicle.grounded = 0; tick(1.0); c.vehicle.grounded = 4; tick(STEP);            // stor luft, rätt väg
  const afterAir = c.stunt.meter;
  c.vehicle.grounded = 0; tick(1.0); c.vehicle.currQuat = { x: 0, y: 0, z: 1, w: 0 }; c.vehicle.grounded = 4; tick(STEP); // landar på taket
  c.vehicle.currQuat = { x: 0, y: 0, z: 0, w: 1 };
  const afterRoof = c.stunt.meter;
  c.vehicle.lv = { x: 3, y: 0, z: 6 }; tick(1.0); c.vehicle.lv = { x: 0, y: 0, z: 6 }; tick(0.3); // sladd 1 s
  const afterDrift = c.stunt.meter;
  const early = sb.boost(c);
  c.stunt.meter = 1.2;
  const ok1 = sb.boost(c), boostT = c.racer.fx.boost, left = c.stunt.meter;
  const twice = sb.boost(c); // turbo pågår redan
  check('Turbo: regler',
    Math.abs(afterAir - 0.6) < 1e-9 && afterRoof === afterAir && Math.abs(afterDrift - 0.9) < 1e-9 && !early && ok1 && boostT === BONUS.boostTime && Math.abs(left - 0.2) < 1e-9 && !twice,
    `${got.join(', ')}; mätare luft ${afterAir.toFixed(2)}, efter taklandning ${afterRoof.toFixed(2)}, efter sladd ${afterDrift.toFixed(2)}, turbo ${ok1 ? 'ja' : 'nej'} (${boostT} s)`);

  // Riktig fysik på plan mark: en bromssväng ska ge sladdbonus, en vanlig sväng med greppstark bil inte
  const driftRun = (id, plan) => {
    const world = flatWorld();
    const v = new Vehicle(world, RAPIER, CARS[id], { x: 0, y: 0.2, z: 0 });
    v.helper = 0.4;
    const car = { vehicle: v, racer: { finished: false, trackIndex: 0 } };
    const labels = [];
    const b = new StuntBonus({ cars: [car], race: { running: true }, events: { emit: (n, d) => n === 'stunt' && labels.push(d.label) } });
    for (let t = 0; t < 5.5; t += STEP) { v.update(STEP, plan(t)); world.step(); v.snapshot(); b.step(STEP); }
    return labels;
  };
  const brakeTurn = (t) => (t < 2.5 ? { throttle: 1, steer: 0 } : t < 2.8 ? { throttle: -1, steer: 1 } : t < 4.5 ? { throttle: 1, steer: 1 } : { throttle: 1, steer: 0 });
  const straight = () => ({ throttle: 1, steer: 0 });
  const dGlid = driftRun('glidaren', brakeTurn), dRak = driftRun('rasket', straight);
  check('Turbo: sladd på plan mark', dGlid.some((l) => l.includes('SLADD')) && dRak.length === 0,
    `Glidaren bromssväng: ${dGlid.join(', ') || 'ingen'}; Rasket rakt fram: ${dRak.join(', ') || 'ingen'}`);

  // Helt lopp: åtta datorförare med vapen och stuntbonus ska alla gå i mål
  for (const level of [kvarteret, tradgarden]) {
    reseed('turbo' + level.id);
    const world = createWorld(RAPIER);
    const lvl = buildLevel({ world, RAPIER, level });
    const T = lvl.track;
    const race = new Race(T, { laps: 3, countdown: 0.01 });
    const field = buildField(CARS.rasket, 7, 'normal');
    field.push({ name: 'Extra', def: CARS.rasket, skill: 0.9, lane: 0, topMul: 1 });
    const cars = field.map((f, slot) => {
      const g = T.gridSlot(slot);
      const v = new Vehicle(world, RAPIER, f.def, { ...g, y: g.y + 0.2 });
      v.baseTopMul = f.topMul;
      return { vehicle: v, ai: new AiDriver(T, { skill: f.skill, lane: f.lane }), racer: race.addRacer(v, { name: f.name }) };
    });
    const weapons = new WeaponSystem({ world, RAPIER, track: T, race, cars });
    const kinds = {};
    let boosts = 0, resets = 0, bad = 0, t = 0, gave = false;
    const bonus = new StuntBonus({ cars, race, track: T, events: { emit: (n, d) => { if (n === 'stunt') kinds[d.label] = (kinds[d.label] || 0) + 1; else boosts++; } } });
    const vehicles = cars.map((c) => c.vehicle);
    for (; t < 360 && !cars.every((c) => c.racer.finished); t += STEP) {
      weapons.update(STEP);
      for (const c of cars) c.vehicle.update(STEP, race.canDrive ? c.ai.controls(c.vehicle, STEP, vehicles) : { throttle: 0, steer: 0 });
      world.step();
      for (const c of cars) { c.vehicle.snapshot(); const p = c.vehicle.position; if (!Number.isFinite(p.x + p.y + p.z)) bad++; }
      race.update(STEP);
      if (race.running && !gave) { gave = true; for (const c of cars) c.stunt.meter = 1; } // ett steg var vid start: används det?
      bonus.step(STEP);
      for (const c of cars) {
        const p = c.vehicle.position;
        if (p.y < -2 || Math.abs(p.x) > lvl.half || Math.abs(p.z) > lvl.half || c.racer.stuckTime > 4 || c.racer.fell) {
          resets++;
          const rp = race.respawnPose(c.racer);
          c.vehicle.place({ ...rp, y: rp.y + 0.2 });
          race.resyncRacer(c.racer);
          c.ai.reset();
        }
      }
    }
    const done = cars.filter((c) => c.racer.finished).length;
    const stunts = Object.values(kinds).reduce((a, b) => a + b, 0);
    check(`Turbo: lopp ${level.name}`, done === 8 && bad === 0 && stunts > 0 && boosts >= 6,
      `i mål ${done}/8 på ${t.toFixed(0)} s, stunts ${stunts} (${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}), turbor ${boosts}, återsättningar ${resets}`);
  }
}

// 11e. Spola tillbaka: bilen backar längs sitt eget spår och får tillbaka farten (kör: npm test spola)
if (!only || only === 'spola') {
  const world = flatWorld();
  const v = new Vehicle(world, RAPIER, CARS.glidaren, { x: 0, y: 0.2, z: 0 });
  const car = { vehicle: v, racer: { finished: false, trackIndex: 5, lastValidIndex: 5, nextCp: 0 } };
  const race = { running: true };
  const got = [];
  const rw = new Rewind({ cars: [car], race, events: { emit: (n, d) => got.push(d.phase) } });
  const trail = [];
  let t = 0;
  const run = (sec, ctl) => { for (const end = t + sec; t < end; t += STEP) { v.update(STEP, car.rewinding ? { throttle: 0, steer: 0 } : ctl); world.step(); rw.step(STEP); v.snapshot(); trail.push([t, v.position.x, v.position.z]); } };
  run(0.5, { throttle: 1, steer: 0 });
  const tooEarly = rw.start(car); // mindre än en sekund sparad
  run(4.5, { throttle: 1, steer: 0 });
  const tCrash = t, speedBefore = Math.abs(v.speed);
  // Krasch: bilen kastas upp i luften på taket, långt åt sidan
  v.body.setTranslation({ x: 9, y: 2, z: v.position.z }, true);
  v.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
  run(0.4, { throttle: 0, steer: 0 });
  const tStart = t;
  const ok = rw.start(car), twice = rw.start(car);
  while (car.rewinding && t < tStart + 5) run(STEP, { throttle: 1, steer: 0 });
  const took = t - tStart;
  const lv = v.body.linvel(), q = v.body.rotation();
  const speedAfter = Math.hypot(lv.x, lv.z), up = 1 - 2 * (q.x * q.x + q.z * q.z);
  // Var var bilen tre sekunder före spolningen?
  const want = trail.find((s) => s[0] >= tStart - REWIND.back);
  const miss = Math.hypot(v.position.x - want[1], v.position.z - want[2]);
  run(1.5, { throttle: 1, steer: 0 }); // fortsätter köra som vanligt efteråt
  const rolls = Math.abs(v.speed) > speedAfter * 0.9 && v.grounded >= 3;
  const u2 = rw.start(car); while (car.rewinding) run(STEP, { throttle: 1, steer: 0 });
  run(1.5, { throttle: 1, steer: 0 });
  const u3 = rw.start(car); while (car.rewinding) run(STEP, { throttle: 1, steer: 0 });
  run(1.5, { throttle: 1, steer: 0 });
  const u4 = rw.start(car); // slut på spolningar
  rw.clear(car);
  check('Spola: tillbaka på spåret',
    !tooEarly && ok && !twice && miss < 1.2 && up > 0.9 && speedAfter > 0.5 * speedBefore && took < REWIND.playTime + 0.2 && rolls,
    `miss ${miss.toFixed(2)} m från läget 3 s tidigare, fart ${speedAfter.toFixed(1)} av ${speedBefore.toFixed(1)} m/s, upprätt ${up.toFixed(2)}, tog ${took.toFixed(2)} s`);
  check('Spola: antal och regler', u2 && u3 && !u4 && car.rewind.uses === 0 && car.rewind.buf.length === 0 && got.join(',') === 'start,end,start,end,start,end' && tCrash > 0,
    `tre spolningar gick, den fjärde nekades, händelser ${got.join(' ')}`);
}

// 11d. Minikarta: varje bana och dess genvägar ryms inom kartan med rätt proportioner (kör: npm test karta)
if (!only || only === 'karta') {
  const rect = fitMap([{ x: -10, z: -5 }, { x: 10, z: 5 }], 200, 10);
  const [ax, ay] = rect.map(-10, -5), [bx, by] = rect.map(10, 5);
  const okRect = Math.abs(ax - 10) < 1e-9 && Math.abs(bx - 190) < 1e-9 && Math.abs((by - ay) - (bx - ax) / 2) < 1e-9 && Math.abs((ay + by) / 2 - 100) < 1e-9;
  const outside = [];
  for (const level of [...FIELD_LEVELS]) {
    const world = createWorld(RAPIER);
    const T = buildLevel({ world, RAPIER, level }).track;
    const all = [...T.pts, ...(T.shortcuts || []).flatMap((sc) => sc.path?.pts || [])];
    const f = fitMap(all, 256, 18);
    const bad = all.filter((p) => { const [x, y] = f.map(p.x, p.z); return x < 17.9 || x > 238.1 || y < 17.9 || y > 238.1; }).length;
    if (bad) outside.push(`${level.name} ${bad}`);
  }
  check('Minikarta', okRect && outside.length === 0, `rektangel ${okRect ? 'rätt' : 'FEL'}, banor utanför kartan: ${outside.join(', ') || 'inga'} (${FIELD_LEVELS.length} banor)`);
}

// 11g. Körhjälp: en ovan tangentförare (gasen i botten, styr allt eller inget, reagerar sent)
// ska klara två varv utan att sättas tillbaka med Mycket hjälp, och skrapa klart mindre
// i väggarna än utan broms- och styrhjälpen (kör: npm test korhjalp)
if (!only || only === 'korhjalp') {
  const { helpControls } = await import('../src/vehicle/driveHelp.js');
  const drive = (level, help) => {
    const world = createWorld(RAPIER);
    const T = buildLevel({ world, RAPIER, level }).track;
    const race = new Race(T, { laps: 2, countdown: 0.01 });
    const g = T.gridSlot(0);
    const car = new Vehicle(world, RAPIER, CARS.rasket, { ...g, y: g.y + 0.2 });
    car.helper = 1;
    const racer = race.addRacer(car, { isPlayer: true });
    const delay = Math.round(0.15 / STEP), hist = [];
    let wall = 0, resets = 0, t = 0;
    for (; t < 200 && race.state !== 'finished'; t += STEP) {
      const i = Math.max(0, racer.trackIndex), tp = T.poseAt((i + Math.round(4 / T.spacing)) % T.N, 0), p = car.position, q = car.currQuat;
      const fx = 2 * (q.x * q.z + q.w * q.y), fz = 1 - 2 * (q.x * q.x + q.y * q.y);
      const dx = tp.x - p.x, dz = tp.z - p.z;
      const ang = Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz);
      hist.push(Math.abs(ang) > 0.1 ? Math.sign(ang) : 0);
      const c = race.canDrive ? helpControls({ throttle: 1, steer: hist.length > delay ? hist[hist.length - 1 - delay] : 0 }, car, racer, T, help) : { throttle: 0, steer: 0 };
      car.update(STEP, c); world.step(); car.snapshot(); race.update(STEP);
      if (car.wallTime > 0.25) wall += STEP;
      if (racer.stuckTime > 4 || car.position.y < -2 || racer.fell) { resets++; const rp = race.respawnPose(racer); car.place({ ...rp, y: rp.y + 0.2 }); race.resyncRacer(racer); racer.fell = false; }
    }
    return { done: race.state === 'finished', time: race.time, wall, resets };
  };
  // Regler: ingen hjälp ändrar ingenting, för hög fart inför en kurva bromsar
  const same = { throttle: 1, steer: 0.3 };
  const off = helpControls(same, { grounded: 4 }, { trackIndex: 0 }, { lineSpeed: [1] }, 0) === same;
  for (const level of [kitchen, kvarteret]) {
    const a = drive(level, 0), b = drive(level, 1);
    check(`Körhjälp ${level.name}`, off && b.done && b.resets === 0 && b.wall < 3 && b.wall < a.wall * 0.5 && b.time < a.time,
      `utan broms- och styrhjälp ${a.time.toFixed(0)} s, väggkontakt ${a.wall.toFixed(1)} s, återsatt ${a.resets}; med Mycket ${b.time.toFixed(0)} s, väggkontakt ${b.wall.toFixed(1)} s, återsatt ${b.resets}`);
  }
}

// 11h. Sidovägar som bara spelaren tar: husdjursluckan och altanen i Köket,
// kartongen på Lagret och avloppsröret på Kvarteret (kör: npm test sidovagar)
if (!only || only === 'sidovagar') {
  const { helpControls } = await import('../src/vehicle/driveHelp.js');
  const setup = (level, pose) => {
    const world = createWorld(RAPIER);
    const T = buildLevel({ world, RAPIER, level }).track;
    const race = new Race(T, { laps: 3, countdown: 0.01 });
    const car = new Vehicle(world, RAPIER, CARS.rasket, { y: 0.2, ...pose });
    car.helper = 1;
    const racer = race.addRacer(car, { isPlayer: true });
    while (!race.canDrive) race.update(STEP);
    car.place({ y: 0.2, ...pose });
    race.resyncRacer(racer);
    const step = (c, help = 1) => { car.update(STEP, help ? helpControls(c, car, racer, T, help) : c); world.step(); car.snapshot(); race.update(STEP); };
    const toward = (x, z) => {
      const p = car.position, q = car.currQuat;
      const fx = 2 * (q.x * q.z + q.w * q.y), fz = 1 - 2 * (q.x * q.x + q.y * q.y);
      const dx = x - p.x, dz = z - p.z;
      return Math.max(-1, Math.min(1, Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz) / 0.35));
    };
    return { T, race, car, racer, step, toward };
  };

  // Köket. Utan styrning följer bilen vägen förbi luckan. Ett tryck åt vänster
  // efter matbordet och körhjälpen siktar genom luckan. Sedan över altanen
  // (mållinjen räknas där ute), in genom pardörrarna och vidare runt banan.
  {
    const from = { x: 4, z: 3, heading: 0 };
    const a = setup(kitchen, from);
    for (let t = 0; t < 5; t += STEP) a.step({ throttle: 1, steer: 0 });
    const stays = a.car.position.z < 13.6 && a.car.position.x < 2;

    const b = setup(kitchen, from);
    let t = 0, flapT = -1, maxY = 0;
    for (; t < 8 && b.car.position.z < 14.8; t += STEP) { const z = b.car.position.z; b.step({ throttle: 1, steer: z > 6.6 && z < 7.4 ? 1 : 0 }); maxY = Math.max(maxY, b.car.position.y); }
    const through = b.car.position.z >= 14.8 && Math.abs(b.car.position.x - 4) < 0.5;
    flapT = t;
    const wps = [[0, 17.2], [-9, 16.6], [-11.4, 15.8], [-12.6, 14.0], [-14.6, 12.2]];
    let w = 0;
    for (; t < 30 && w < wps.length; t += STEP) {
      const p = b.car.position;
      if (Math.hypot(wps[w][0] - p.x, wps[w][1] - p.z) < 1.0) { w++; continue; }
      const st = b.toward(...wps[w]);
      b.step({ throttle: Math.abs(st) > 0.6 ? 0.25 : 0.7, steer: st }); // lugnt i svängarna, däcket är smalt
    }
    const lineOnDeck = b.racer.started && b.racer.nextCp >= 1;
    const cp0 = b.racer.nextCp;
    for (; t < 45 && b.racer.nextCp < cp0 + 3; t += STEP) {
      const i = Math.max(0, b.racer.trackIndex), tp = b.T.poseAt((i + Math.round(4 / b.T.spacing)) % b.T.N, 0);
      b.step({ throttle: 1, steer: b.toward(tp.x, tp.z) });
    }
    check('Köket: luckan och altanen', stays && through && w === wps.length && lineOnDeck && b.racer.nextCp >= cp0 + 3 && b.racer.stuckTime < 2,
      `utan styrning ${stays ? 'kvar på vägen' : 'FEL: lämnar vägen'}, genom luckan ${through ? 'efter ' + flapT.toFixed(1) + ' s' : 'FEL'}, altanen ${w}/${wps.length} punkter, mållinjen ${lineOnDeck ? 'räknas' : 'FEL'}, kontrollpunkt ${b.racer.nextCp} efter ${t.toFixed(0)} s`);
  }

  // Lagret: ett tryck åt höger norrut i gång 12, så siktar körhjälpen ut
  // genom öppningen, genom den tomma kartongen och tillbaka in på vägen.
  {
    const from = { x: -10, z: -12, heading: 0 };
    const a = setup(lagret, from);
    for (let t = 0; t < 2.5; t += STEP) a.step({ throttle: 1, steer: 0 });
    const stays = Math.abs(a.car.position.x + 10) < 1.2 && a.car.position.z > -4;
    const b = setup(lagret, from);
    let inside = false, back = false, t = 0;
    for (; t < 10 && !back; t += STEP) {
      const p = b.car.position;
      if (p.x < -12.2 && p.x > -13.4 && p.z > 2.4 && p.z < 3.6) inside = true;
      if (inside && p.z > 10 && Math.abs(p.x + 10) < 1.3) back = true;
      b.step({ throttle: 1, steer: p.z > -5.5 && p.z < -3.5 ? -1 : 0 });
    }
    check('Lagret: kartongen', stays && inside && back && b.racer.stuckTime < 1,
      `utan styrning ${stays ? 'kvar på vägen' : 'FEL: lämnar vägen'}, genom kartongen ${inside ? 'ja' : 'FEL'}, tillbaka på vägen ${back ? 'efter ' + t.toFixed(1) + ' s' : 'FEL vid ' + b.car.position.x.toFixed(1) + ',' + b.car.position.z.toFixed(1)}`);
  }

  // Lagret: genvägen genom det tomma facket och under gaffeltruckens pall
  {
    const c = setup(lagret, { x: 10, z: -1, heading: 0 });
    const wps = [[10, 4.6], [9.0, 6.8], [6.8, 9.6], [4, 9.9], [2.6, 9.2], [0.6, 6.2]];
    let w = 0, t = 0, under = false;
    for (; t < 8 && w < wps.length; t += STEP) {
      const p = c.car.position;
      if (Math.hypot(wps[w][0] - p.x, wps[w][1] - p.z) < 0.8) { w++; continue; }
      if (Math.abs(p.x - 2.6) < 0.5 && Math.abs(p.z - 9.1) < 0.9) under = true;
      c.step({ throttle: 0.7, steer: c.toward(wps[w][0], wps[w][1]) }, 0.4);
    }
    check('Lagret: genvägen under trucken', w === wps.length && under && c.car.upY > 0.9,
      `${w}/${wps.length} punkter efter ${t.toFixed(1)} s, under pallen ${under ? 'ja' : 'FEL'}, slut vid ${c.car.position.x.toFixed(1)},${c.car.position.z.toFixed(1)}`);
  }

  // Kvarteret: rakt genom avloppsröret på byggplatsen utan att fastna
  {
    const c = setup(kvarteret, { x: -2.8, z: -43.85, heading: Math.PI / 2 });
    let maxY = 0, off = 0;
    for (let t = 0; t < 3 && c.car.position.x < 3; t += STEP) { c.step({ throttle: 1, steer: 0 }, 0); maxY = Math.max(maxY, c.car.position.y); off = Math.max(off, Math.abs(c.car.position.z + 43.85)); }
    check('Kvarteret: avloppsröret', c.car.position.x >= 3 && maxY < 0.3 && off < 0.6,
      `ut på andra sidan vid x ${c.car.position.x.toFixed(1)}, högst ${maxY.toFixed(2)} m, som mest ${off.toFixed(2)} m från rörets mitt`);
  }
}

// 11f. Rivaler: en i taget, seger öppnar nästa, tre rivaler ger en bil (kör: npm test rivaler)
if (!only || only === 'rivaler') {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
  const R = await import('../src/race/rivals.js');
  const ids = [...ALL_LEVELS.map((l) => l.id)];
  const dataOk = R.RIVALS.length === 8 && new Set(R.RIVALS.map((r) => r.id)).size === 8 && new Set(R.RIVALS.map((r) => r.name)).size === 8
    && R.RIVALS.every((r) => ids.includes(r.level) && (!r.evening || ALL_LEVELS.find((l) => l.id === r.level).evening) && (!r.reward || CARS[r.reward]) && r.line.length > 10)
    && R.RIVALS.every((r, i) => i === 0 || r.skill >= R.RIVALS[i - 1].skill);
  const open0 = R.RIVALS.map((_, i) => R.isRivalOpen(i)).join('');
  const lost = R.recordDuel('kork', 2);
  const win = R.recordDuel('kork', 1), again = R.recordDuel('kork', 1);
  const open1 = R.RIVALS.map((_, i) => R.isRivalOpen(i)).join('');
  R.recordDuel('fjader', 1);
  const rut = R.recordDuel('rut', 1);
  store['revolt.rivals'] = '{"beaten":["kork",7,"finns-inte","kork"]}';
  const bad = R.loadRivals();
  store['revolt.rivals'] = JSON.stringify({ beaten: R.RIVALS.map((r) => r.id).slice(0, 7) });
  const last = R.recordDuel('mastaren', 1);
  const e = R.rivalEntry(R.RIVALS[3], CARS.rasket);
  check('Rivaler', dataOk && open0 === 'truefalsefalsefalsefalsefalsefalsefalse' && !lost.won && win.won && win.first && win.next.id === 'fjader' && !again.first
    && open1.startsWith('truetruefalse') && rut.cars.join() === 'giraffen' && bad.beaten.join() === 'kork' && last.all && !last.next
    && e.name === 'Bromsklossen' && e.def.cls === 'Rookie' && e.def.id !== 'rasket' && e.def.colors.body === R.RIVALS[3].colors.body,
    `8 rivaler på ${new Set(R.RIVALS.map((r) => r.level)).size} banor, första segern öppnar ${win.next.name}, ${rut.cars} vid tredje, trasig sparfil ${bad.beaten.join() === 'kork' ? 'rättad' : 'FEL'}, sista ger ${last.cars.join() || 'ingen ny bil'}`);
  delete globalThis.localStorage;
}

// 12. Upplåsning: startbilar, cuper, snabbspår, tidsutmaning och trasig sparfil
if (!only) {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
  const P = await import('../src/race/progress.js');
  const n = () => P.progressSummary().carsUnlocked;
  const perClass = {};
  for (const id of CAR_ORDER) perClass[CARS[id].cls] = (perClass[CARS[id].cls] || 0) + 1;
  const counts = [n()];
  const fast = P.applyRaceWin('Rookie');
  const tt = P.applyTimeTrial('lagret', P.CHALLENGE.lagret - 0.5);
  for (const c of ['brons', 'silver', 'guld', 'platina']) { P.applyCupWin(c); counts.push(n()); }
  store['revolt.progress'] = '{"unlocked":5,"won":["brons",7],"unlockedCars":[null,"finns-inte"],"ttBeaten":[]}';
  const bad = P.loadProgress();
  const okBad = bad.unlocked.join() === 'brons,silver' && bad.unlockedCars.length === 5 && !Object.keys(bad.ttBeaten).length;
  check('Upplåsning', CAR_ORDER.length === 21 && perClass.Rookie === 5 && CLASSES.slice(1).every((c) => perClass[c] === 4)
    && counts[0] === P.START_CARS.length && P.START_CARS.includes('nallen') && fast.length === 1
    && tt.beaten && tt.cars[0] === 'lerkakan' && counts[4] === CAR_ORDER.length && okBad,
    `bilar ${CAR_ORDER.length}, upplåsta efter start/cuper ${counts.join('→')}, snabbspår ${fast}, tidsutmaning ${tt.cars}, trasig sparfil ${okBad ? 'rättad' : 'FEL'}`);
  delete globalThis.localStorage;
}

// 12b. Minne: banrekord och sparat mästerskap överlever omladdning, och trasig
// sparad data faller tillbaka på tomt (kör: npm test minne)
if (!only || only === 'minne') {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
  const R = await import('../src/race/records.js');
  const C = await import('../src/race/championship.js');
  const a = R.recordLap('lagret', 30, 'rasket', 1), b = R.recordLap('lagret', 32, 'nallen', 1), c = R.recordLap('lagret', 28, 'nallen', 1);
  const kept = R.bestLap('lagret', 1), car = R.loadRecords().lagret.car;
  const rebuilt = R.recordLap('lagret', 40, 'rasket', 2); // ombyggd bana: gammalt rekord gäller inte
  const oldLayout = R.bestLap('lagret', 1), newLayout = R.bestLap('lagret', 2);
  const nope = R.recordLap('kitchen', 0, 'rasket', 1);
  store['revolt.records'] = '{"lagret":{"lap":"x"},"kitchen":{"lap":-1},"museet":{"lap":20,"layout":"a"},"skejtparken":[1]}';
  const bad = R.loadRecords();
  const recOk = a.improved && !b.improved && b.best === 30 && c.improved && kept === 28 && car === 'nallen' && rebuilt.improved && oldLayout == null && newLayout === 40
    && !nope.improved && Object.keys(bad).join() === 'museet' && bad.museet.layout === 1;
  // Mästerskap: åtta förare, spelaren tvåa → nästa lopp sparas; femma → ett försök mindre; tre femmor → ute och rensat
  const field = (pos) => [{ name: 'Du', position: pos, isPlayer: true }, ...['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((n, i) => ({ name: n, position: i + 1 + (i + 1 >= pos ? 1 : 0) }))];
  const cup = new C.Championship(C.CUPS[1], 'rasket');
  C.saveCupState(cup);
  const s0 = C.loadCupState();
  const r1 = cup.record(field(2));
  const s1 = C.loadCupState();
  const r2 = cup.record(field(5));
  const s2 = C.loadCupState();
  store['revolt.cup'] = '{"cup":"silver","carId":"rasket","round":9,"tries":2}';
  const badCup = C.loadCupState();
  store['revolt.cup'] = JSON.stringify({ cup: 'silver', carId: 'rasket', round: 1, tries: 2, points: [['Du', 6], ['A', 10], [3, 'x']] });
  const resumed = C.loadCupState();
  resumed.record(field(5)); const r3 = resumed.record(field(6));
  const gone = C.loadCupState();
  const cupOk = s0 && s0.round === 0 && s0.tries === 3 && r1 === 'next' && s1.round === 1 && s1.points.get('Du') === 6 && s1.points.get('A') === 10
    && r2 === 'retry' && s2.tries === 2 && s2.round === 1 && badCup === null && resumed && resumed.points.size === 2 && resumed.cup.id === 'silver'
    && r3 === 'failed' && gone === null;
  check('Minne', recOk && cupOk, `rekord ${recOk ? 'sparas, bara bättre varv skriver, ombyggd bana nollar, trasigt faller bort' : 'FEL'}; mästerskap ${cupOk ? 'sparas efter varje lopp, fortsätts med rätt poäng, trasigt ger inget, utslagen rensas' : 'FEL'}`);
  delete globalThis.localStorage;
}

// 13. Banregistret: en bana registreras på fem ställen (LEVELS, den här sviten,
// menyns beskrivning, musiken, utmaningstiden). Fyra banor saknade länge musik
// utan att något sa till; nu faller testet när ett ställe glöms.
if (!only) {
  const { TRACKS } = await import('../src/audio/music.js');
  const { CHALLENGE } = await import('../src/race/progress.js');
  const menuSrc = readFileSync(new URL('../src/ui/menuParts.js', import.meta.url), 'utf8');
  const b0 = menuSrc.indexOf('const BLURB = {');
  const blurb = menuSrc.slice(b0, menuSrc.indexOf('\n};', b0));
  const missing = [];
  for (const l of ALL_LEVELS) {
    if (!TRACKS[l.music ?? l.id]) missing.push(`${l.id} musik`);
    if (!(l.id in CHALLENGE)) missing.push(`${l.id} utmaningstid`);
    if (!new RegExp(`\\n  ${l.id}:`).test(blurb)) missing.push(`${l.id} beskrivning`);
  }
  check('Banregister', missing.length === 0, missing.length ? `saknas: ${missing.join(', ')}` : `${ALL_LEVELS.length} banor med beskrivning, musik och utmaningstid`);
}

// 13z. Banvalets förhandsvisning får aldrig byggas när loppet väl har startat: då körde
// demobanan över loppet (2026-12-17, klick inom 0,65 s efter att musen nått en ny bana)
if (!only || only === 'menyn') {
  const scr = {}, run = async (change) => {
    const menu = { open: true, screen: scr }; let built = 0;
    soon(menu, () => scr, () => { built++; }, 5);
    change(menu);
    await new Promise((r) => setTimeout(r, 25));
    return built;
  };
  const stay = await run(() => {}), raced = await run((m) => { m.open = false; }), left = await run((m) => { m.screen = {}; });
  check('Förhandsvisning menyn', stay === 1 && raced === 0 && left === 0, `kvar ${stay}, loppet startat ${raced}, annan skärm ${left}`);
}

// 14. Varvmatrisen: alla 21 bilar tre varv på alla tio banor, 210 körningar.
// Varje bana körs i en egen process (`--varv <bana>`), tre åt gången, så att
// hela matrisen tar omkring sju minuter i stället för tjugofem.
if (!only) {
  for (const r of await lapMatrix(ALL_LEVELS)) check(r.name, r.ok, r.info);
}

// Resultat
let fail = 0;
for (const r of results) {
  if (!r.ok) fail++;
  console.log(`${r.ok ? 'OK  ' : 'FEL '} ${r.name.padEnd(26)} ${r.info}`);
}
console.log(fail ? `\n${fail} test misslyckades` : `\nAlla ${results.length} test gick igenom`);
process.exit(fail ? 1 : 0);
