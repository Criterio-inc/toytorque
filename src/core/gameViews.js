import { WEAPONS } from '../weapons/defs.js';
import * as THREE from 'three';
import { ordinal } from '../ui/hud.js';
import { clearSpot } from '../camera/chaseCamera.js';

// ---------------------------------------------------------------------------
// Vyer som Game använder men som inte är spelregler: delad skärm med
// spelare 2:s lilla HUD, och filmkameran bakom menyn. Utbrutna ur game.js
// för att hålla den filen hanterbar.
// ---------------------------------------------------------------------------

// Delad skärm: spelare 1 överst, spelare 2 nederst (utan efterbehandling)
export function renderSplit(g, dt) {
  const r = g.renderer;
  const w = window.innerWidth, h = window.innerHeight, hh = Math.floor(h / 2);
  const car = g.p2, root = car.model.root, rs = g.race.state;
  g.chase2.update(dt, root.position, root.quaternion, car.vehicle.body.linvel(), car.vehicle.speed, car.vehicle.def.topSpeed, {
    phase: rs === 'intro' ? 'intro' : car.racer.finished ? 'finish' : 'race',
    introLeft: g.race.intro, introLen: g.race.introLen, gridCenter: g.gridCenter,
  });
  g.camera.aspect = g.camera2.aspect = w / hh;
  g.camera.updateProjectionMatrix();
  g.camera2.updateProjectionMatrix();
  hud2Update(g);
  r.setScissorTest(true);
  r.setViewport(0, hh, w, h - hh); r.setScissor(0, hh, w, h - hh);
  r.render(g.scene, g.camera);
  r.setViewport(0, 0, w, hh); r.setScissor(0, 0, w, hh);
  r.render(g.scene, g.camera2);
  r.setScissorTest(false);
  r.setViewport(0, 0, w, h);
}

// Liten HUD för spelare 2 i nedre halvan
function hud2Update(g) {
  let el = document.getElementById('hud2');
  if (!el) {
    el = document.createElement('div');
    el.id = 'hud2';
    document.body.appendChild(el);
  }
  const p2 = g.p2, r = p2.racer, v = p2.vehicle;
  const w = r.weapon ? `${WEAPONS[r.weapon.id]?.name ?? r.weapon.id}${r.weapon.shots > 1 ? ' ×' + r.weapon.shots : ''}` : r.roulette > 0 ? '…' : '';
  const m = p2.stunt?.meter ?? 0;
  const turbo = g.bonus ? `<div class="p2turbo">Turbo ${'●'.repeat(Math.floor(m))}${'○'.repeat(3 - Math.floor(m))}</div>` : '';
  const left = p2.rewindLeft ?? p2.rewind?.uses;
  const rew = g.rewind && left != null ? `<div class="p2rew${left === 0 ? ' empty' : ''}">Spola ${left}</div>` : '';
  // Samma varningar som spelare 1 får: fel håll, och sista varvet en stund
  if (r.lap !== p2.lapSeen) { p2.lapSeen = r.lap; if (r.lap === g.race.laps && !r.finished) p2.finalUntil = performance.now() + 2000; }
  const msg = r.wrongWay && !r.finished ? '<div class="p2msg warn">FEL HÅLL!</div>' : performance.now() < (p2.finalUntil || 0) ? '<div class="p2msg">SISTA VARVET!</div>'
    : performance.now() < (p2.popUntil || 0) ? `<div class="p2msg">${p2.popLabel}</div>` : '';
  const txt = `<div class="p2pos">${r.position}<sup>${ordinal(r.position)}</sup></div><div class="p2lap">Varv ${Math.min(r.lap, g.race.laps)}/${g.race.laps}</div><div class="p2w">${w}</div>${turbo}${rew}${msg}<div class="p2spd">${Math.round(Math.abs(v.speed) * 3.6)} km/h</div><div class="p2name">Spelare 2</div>`;
  if (el._t !== txt) { el.innerHTML = txt; el._t = txt; }
}

// Filmkamera bakom menyn: följer en bil i taget, ibland från en fast
// punkt vid banan som bilen susar förbi.
export function direct(g, dt) {
  const D = g.director;
  D.t -= dt;
  if (D.t <= 0 || !D.car) {
    D.car = g.cars[Math.floor(Math.random() * g.cars.length)];
    D.kind = Math.random() < 0.45 ? 'trackside' : 'chase';
    D.t = D.kind === 'trackside' ? 4.5 : 6;
    g.chase.snap = true;
    if (D.kind === 'trackside') {
      // Ställ kameran en bit fram längs banan, vid sidan av vägen
      const T = g.track, i = D.car.racer.trackIndex >= 0 ? D.car.racer.trackIndex : 0;
      const side = Math.random() < 0.5 ? 1 : -1;
      const idx = i + Math.round(9 / T.spacing);
      const p = T.poseAt(idx, side * (T.roadHalf + 0.6));
      D.spot = clearSpot(g.world, g.RAPIER, new THREE.Vector3(p.x, p.y + 0.35 + Math.random() * 0.5, p.z), T.poseAt(idx));
    }
  }
  if (D.kind === 'trackside') {
    const target = D.car.model.root.position;
    g.camera.position.copy(D.spot);
    g.camera.lookAt(target.x, target.y + 0.05, target.z);
    const d = D.spot.distanceTo(target);
    g.camera.fov = Math.max(18, Math.min(55, 50 - d * 2.5)); // zoomar in när bilen är långt bort
    g.camera.updateProjectionMatrix();
  }
  return D.car;
}

// Himmel som vertikal gradient: skyGradient = [topp, horisont, (botten)]
export function makeSkyTexture(stops) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  const cols = stops.map((s) => '#' + new THREE.Color(s).getHexString());
  g.addColorStop(0, cols[0]);
  g.addColorStop(0.5, cols[1]);
  g.addColorStop(1, cols[2] ?? cols[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

// Nivåns ljus (valfritt i nivådatan):
//   lighting: { sun: {color, intensity, offset:[x,y,z]}, hemi: {sky, ground, intensity},
//               exposure, envIntensity, shadow: {range, size} }
// shadow.at: [x, z] ställer skuggbilden fast mitt i ett rum i stället för runt bilen. Inomhus
// måste hela taket och alla väggar vara med, annars lyser solen rakt igenom längre bort.
// shadow.range är hur långt från bilen (m) skuggor ritas. Stora utomhusbanor
// behöver mer än standardvärdet för att träd och hus längre fram ska skugga vägen.
export function applyLighting(g, Lt) {
  const sun = Lt.sun || {}, hemi = Lt.hemi || {}, sh = Lt.shadow || {};
  g.sun.color.set(sun.color ?? 0xfff1dc);
  g.sun.intensity = sun.intensity ?? 2.1;
  g.sunOffset.set(...(sun.offset ?? [14, 26, 9]));
  g.hemi.color.set(hemi.sky ?? 0xfff6e8);
  g.hemi.groundColor.set(hemi.ground ?? 0x6d6457);
  g.hemi.intensity = hemi.intensity ?? 0.75;
  g.renderer.toneMappingExposure = Lt.exposure ?? 1.05;
  g.scene.environmentIntensity = Lt.envIntensity ?? 0.55;
  // envFromSky: blanka ytor speglar banans egen himmel (kväll med våt väg).
  // Himlen ritas en gång till en liten omgivningsbild när banan laddas.
  g.skyEnv?.dispose();
  g.skyEnv = null;
  if (Lt.envFromSky && g.sky) {
    const tmp = new THREE.Scene(), parent = g.sky.parent;
    tmp.add(g.sky);
    const pm = new THREE.PMREMGenerator(g.renderer);
    g.skyEnv = pm.fromScene(tmp, 0.02, 0.1, 400);
    pm.dispose();
    parent?.add(g.sky);
  }
  g.scene.environment = g.skyEnv ? g.skyEnv.texture : g.roomEnv;
  // Följelampa på spelarens bil på mörka banor, så att en mörk bil syns mot ett mörkt golv
  if (Lt.carLamp) {
    const c = Lt.carLamp;
    g.carLamp ||= new THREE.PointLight(0xffffff, 0, 0, 2);
    g.carLamp.color.set(c.color ?? 0xfff0d0);
    g.carLamp.intensity = c.intensity ?? 1.5;
    g.carLamp.distance = c.distance ?? 3;
    g.scene.add(g.carLamp);
  } else if (g.carLamp) g.scene.remove(g.carLamp);
  g.sunAt = sh.at ? new THREE.Vector3(sh.at[0], 0, sh.at[1]) : null;
  const range = sh.range ?? 7, size = sh.size ?? 2048;
  const sc = g.sun.shadow.camera;
  sc.left = sc.bottom = -range; sc.right = sc.top = range;
  // Större skuggkarta har grövre punkter: mindre djupförskjutning så att bilarna behåller skuggan under sig
  g.sun.shadow.bias = range > 10 ? -0.00012 : -0.0004;
  g.sun.shadow.normalBias = range > 10 ? 0.03 : 0.02;
  sc.updateProjectionMatrix();
  if (g.sun.shadow.mapSize.x !== size) {
    g.sun.shadow.mapSize.set(size, size);
    g.sun.shadow.map?.dispose();
    g.sun.shadow.map = null;
  }
}
