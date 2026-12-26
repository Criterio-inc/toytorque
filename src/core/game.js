import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createWorld, STEP, MAX_STEPS_PER_FRAME } from './physics.js';
import { buildLevel } from '../level/levelBuilder.js';
import { Vehicle } from '../vehicle/vehicle.js';
import { CarModel } from '../vehicle/carModel.js';
import { Skidmarks } from '../vehicle/skidmarks.js';
import { CARS, CAR_ORDER } from '../vehicle/carDefs.js';
import { Race } from '../race/race.js';
import { Input } from '../input/input.js';
import { ChaseCamera } from '../camera/chaseCamera.js';
import { Hud, ordinal, formatTime } from '../ui/hud.js';
import { AiDriver } from '../ai/pathFollower.js';
import { buildField } from '../race/field.js';
import { rivalEntry } from '../race/rivals.js';
import { helpControls } from '../vehicle/driveHelp.js';
import { WeaponSystem } from '../weapons/weaponSystem.js';
import { Events } from './events.js';
import { Ghost } from '../race/ghost.js';
import { StartFx } from '../ui/startFx.js';
import { Post } from './post.js';
import { markCar } from './lens.js';
import { Dust } from '../vehicle/dust.js';

// Dammfärg per bana (sand, grus, gatudamm; annars ljus däckrök)
const DUST = { lagret: 0xb4b0a6, spokstaden: 0xd9b88a, tradgarden: 0xcdbb98, kvarteret: 0xb9ad9a, ormen: 0xc4c2ba, granden: 0x8f93a0, verkstaden: 0xaaa69e, varvet: 0xd8c4a0, kryssaren: 0xc8b490, museet: 0x9a8f7c, leksaksaffaren: 0xb0a08c };

// Frigör grafikkortets minne för en hel bana (geometri, material, texturer)
// Kasserar en gammal banas grafik. Material, geometrier och texturer som
// fortfarande används av något i scenen (art-filerna delar en del av dem
// mellan banor) lämnas kvar, annars pollar three.js förkompilering ett kasserat
// material och kastar i en timer.
const TEX_KEYS = ['map', 'roughnessMap', 'emissiveMap', 'normalMap'];
function disposeGroup(group, scene) {
  const live = new Set();
  scene?.traverse((o) => {
    if (o.geometry) live.add(o.geometry);
    for (const m of [].concat(o.material || [])) { live.add(m); for (const k of TEX_KEYS) if (m[k]) live.add(m[k]); }
  });
  const shared = (r) => !!r?.userData?.shared; // cachat i en art-fil (level/artKit.js): delas mellan banor
  group.traverse((o) => {
    if (o.geometry && !live.has(o.geometry) && !shared(o.geometry)) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    for (const m of [].concat(o.material || [])) {
      if (live.has(m) || shared(m)) continue;
      for (const k of TEX_KEYS) if (m[k] && !live.has(m[k])) m[k].dispose();
      m.dispose();
    }
  });
}
import { Replay } from '../race/replay.js';
import { StuntSession } from '../stunt/stunt.js';
import { renderSplit, direct, makeSkyTexture, applyLighting } from './gameViews.js';
import { makeSkyDome } from './sky.js';
import { evening } from '../level/evening.js';
import { Juice } from './juice.js';
import { Rewind } from '../race/rewind.js';
import { StuntBonus } from '../race/stuntBonus.js';
import { Minimap, loadMapOn, carColor } from '../ui/minimap.js';

// ---------------------------------------------------------------------------
// Game: äger renderare, fysikvärld, nivå, bilar, lopp, kamera och HUD.
// Fast fysiksteg med interpolerad rendering emellan.
// ---------------------------------------------------------------------------

const BASE_FOV = 60;

export class Game {
  // build: false bygger ingen bana i konstruktorn (menyn bygger sin demobana själv, annars byggdes två banor vid starten)
  constructor(RAPIER, { container, levels, extraLevels = [], level, carId = 'rasket', opponents = 7, difficulty = 'normal', evening: dusk = false, build = true }) {
    this.RAPIER = RAPIER;
    this.opponents = opponents; this.difficulty = difficulty;
    this.assist = 0.4; // spelarnas körhjälp 0..1 (sätts från inställningarna)
    this.evening = dusk; // kvällsvariant på banor som har en (menyns banval eller ?kvall=1)
    this.levels = levels;
    this.extraLevels = extraLevels; // nivåer utanför banvalet (Stuntarenan)
    this.levelDef = level;
    // Lopplägen: race (vanligt lopp), timetrial (ensam, utan vapen, med spöke),
    // demo (alla datorstyrda bakom menyn), showroom (bilen visas i bilvalet),
    // stunt (fri körning i Stuntarenan, stjärnjakt)
    this.opts = { mode: 'race', laps: null, weapons: true };
    this.onAction = null; // appen (menyn) får första tjing på knapptryck

    // Renderare
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Felkontrollen läser varje shaders logg och stoppar upp kompileringen
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    // Miljöbelysning ger blanka golv och lackade bilar något att spegla
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = this.roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.03, 200);

    const hemi = new THREE.HemisphereLight(0xfff6e8, 0x6d6457, 0.75);
    this.scene.add(hemi);
    this.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -7; sc.right = sc.top = 7; sc.near = 1; sc.far = 60;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sc.layers.enable(1); // lager 1: skuggkopior som bara skuggkameran ser (lövverkets enklare kroppar)
    this.scene.add(sun, sun.target);
    this.sun = sun;
    this.sunOffset = new THREE.Vector3(14, 26, 9);

    this.post = new Post(renderer, this.scene, this.camera);
    this.events = new Events();
    // --- Stuntläge: meddelande när en stjärna tas ---
    this.events.on('star', (d) => this.hud.message(d.all ? 'ALLA STJÄRNOR! BONUS UPPLÅST' : `★ ${d.count}/${d.total}`, { time: d.all ? 6 : 1.4 }));
    this.shakeOn = true; // Inställningar: Skakning
    this.juice = new Juice(this); // gnistor, kameraskak, slow motion, konfetti
    // --- Stuntbonus: etikett för spelare 1 ---
    this.events.on('stunt', (d) => {
      if (d.car === this.p1) this.hud.stuntPop(d.label, d.gain);
      else if (d.car === this.p2) { this.p2.popLabel = d.label; this.p2.popUntil = performance.now() + 1500; }
    });
    this.events.on('rewind', (d) => { if (d.car === this.p1) this.hud.rewind(d); else if (d.car === this.p2) this.p2.rewindLeft = d.left; });
    this.input = new Input();
    this.hud = new Hud();
    this.minimap = new Minimap(document.getElementById('minimap'));
    this.mapOn = loadMapOn();
    this.clock = new THREE.Clock();
    this.acc = 0;
    this.frames = 0;
    this.paused = false;
    this.carId = carId;
    this.gfxMode = 'auto';
    this.gfxTier = 0;
    this._gfx = { times: [], t: 0, good: 0, capHits: 0 };

    if (build) this._buildWorld(carId);

    window.addEventListener('resize', () => this.resize());
  }

  // Starta ett nytt lopp / läge. cfg: { level, carId, opponents, difficulty, laps, weapons, mode }
  setup(cfg = {}) {
    if (this.replaying && this.replay?.background) this.replay.end(); // reprisen bakom resultatskärmen avslutas innan världen byggs om
    if (cfg.level) {
      const all = [...this.levels, ...this.extraLevels];
      this.levelDef = (typeof cfg.level === 'object' ? cfg.level : all.find((l) => l.id === cfg.level)) || this.levelDef;
    }
    if (cfg.opponents != null) this.opponents = cfg.opponents;
    if (cfg.difficulty) this.difficulty = cfg.difficulty;
    this.opts = { mode: cfg.mode || 'race', laps: cfg.laps ?? null, weapons: cfg.weapons ?? true, players: cfg.players || 1, carId2: cfg.carId2 || null, rival: cfg.rival || null, locked: !!cfg.locked };
    this.introTime = cfg.intro ?? null; // 0 vid omstart av samma bana: svepet är redan sett
    this.paused = false;
    this._buildWorld(cfg.carId || this.carId);
  }

  get mode() { return this.opts.mode; }

  // Grafik: Tuff (efterbehandling, skarp bild på Retina) eller Enkel (ingen
  // efterbehandling och en bildpunkt per skärmpunkt: ungefär fyra gånger färre
  // pixlar att rita på en Retina-skärm)
  // Grafik: 'auto' (standard: full kvalitet, men sänker sig stegvis när bildrutorna blir
  // långa och går upp igen när det lugnat sig), 'high' (alltid full) eller 'low' (alltid
  // enkel). Enkel behåller färggradering och vinjett, som är billiga, och tar bara bort
  // hörnskuggor, glöd och Retina-upplösning.
  setGraphics(mode) {
    if (typeof mode === 'boolean') mode = mode ? 'low' : 'high';
    this.gfxMode = mode;
    this._applyTier(mode === 'low' ? 2 : 0);
  }

  // Nivå 0: allt. 1: utan hörnskuggor. 2: dessutom pixelkvot 1.
  _applyTier(tier) {
    this.gfxTier = tier;
    this._gfx = { times: [], t: 0, good: 0, capHits: 0 };
    this.post.enabled = true;
    this.post.setQuality({ ao: tier < 1, bloom: this.gfxMode !== 'low', lens: tier < 2 });
    const pr = Math.min(window.devicePixelRatio || 1, tier >= 2 ? 1 : 1.5);
    if (this.renderer.getPixelRatio() !== pr) {
      this.renderer.setPixelRatio(pr);
      this.post.composer.setPixelRatio(pr);
      this.resize();
    }
  }

  // Tidsbudgeten i auto-läget. Var tredje sekund: tar var tjugonde bildruta mer än
  // 25 ms sänks grafiken ett steg; efter tre lugna fönster i rad (under 18 ms) höjs
  // den igen. Når fysiken sitt stegtak bildruta efter bildruta har spiralen börjat
  // (långa bildrutor ger fler fysiksteg som ger längre bildrutor), och då sänks
  // grafiken direkt. Utomhusbanor har hörnskuggorna av redan, så steg 1 hoppas över där.
  _autoGfx(dt, capped) {
    if (this.gfxMode !== 'auto' || this.paused || this.mode === 'demo' || this.mode === 'showroom' || this.replaying) return;
    const G = this._gfx;
    G.times.push(dt); G.t += dt;
    G.capHits = capped ? G.capHits + 1 : 0;
    if (G.capHits >= 30 && this.gfxTier < 2) return this._gfxStep(1);
    if (G.t < 3) return;
    const s = G.times.sort((a, b) => a - b), p95 = s[Math.floor(s.length * 0.95)] * 1000;
    G.times = []; G.t = 0;
    if (p95 > 25 && this.gfxTier < 2) this._gfxStep(1);
    else if (p95 < 18 && this.gfxTier > 0 && !this._gfxNoUp) { if (++G.good >= 3) this._gfxStep(-1); } // 16,7 ms är en hel bildruta vid 60 Hz
    else G.good = 0;
  }

  _gfxStep(d) {
    let t = this.gfxTier + d;
    if (t === 1 && !this.post.lookAo) t += d; // steg 1 ändrar inget där hörnskuggorna redan är av
    t = Math.max(0, Math.min(2, t));
    if (t === this.gfxTier) return;
    // Höjdes nivån nyss och måste sänkas igen klarar datorn inte den högre nivån på den här
    // banan: då prövas ingen ny höjning förrän banan byts, annars pendlar bilden var femtonde sekund
    if (d < 0) this._gfxUpAt = performance.now();
    else if (performance.now() - (this._gfxUpAt ?? -1e9) < 20000) this._gfxNoUp = true;
    this._applyTier(t);
    if (d > 0) this.hud.message('Grafiken sänks för jämnare bild', { time: 1.5 });
  }

  // Körhjälp för spelarnas bilar (inställningen Av/Normal/Mycket)
  setAssist(v) {
    this.assist = v;
    if (this.player && this.mode !== 'demo') this.player.helper = v;
    if (this.p2) this.p2.vehicle.helper = v;
  }

  _buildWorld(carId) {
    // Gamla grupper kasseras först när både den förra och den nya förkompileringen är klara
    // (se slutet av funktionen). three.js pollar materialen i en timer, och ett kasserat
    // material där kastar. Den förra pollar den gamla gruppens material; den nya kan polla
    // material som den gamla gruppen delar med den nya (bilar, effekter) men som nästa
    // snabba banbyte inte längre har i scenen.
    const prevCompiling = this._compiling, olds = [];
    const later = (group) => olds.push(group);
    // Loppets egna saker (bilar, sladdspår, damm, vapen, startljus, stjärnor) ligger i
    // raceGroup och byts vid varje lopp. Miljön ligger i levelGroup och kan stå kvar.
    if (this.raceGroup) { this.scene.remove(this.raceGroup); later(this.raceGroup); }
    // Ny fysikvärld varje gång (enkelt och utan läckor mellan lopp)
    if (this.world) this.world.free();
    this.world = createWorld(this.RAPIER);
    const L = this.evening && this.levelDef.evening ? evening(this.levelDef) : this.levelDef;
    const key = L === this.levelDef ? 'dag' : 'kväll';

    // Samma bana som redan står byggd (Kör igen, eller loppet startar på banan som visas
    // bakom banvalet): miljön står kvar och bara fysiken byggs om. Det tar en tredjedel av
    // tiden på de stora utebanorna och nästan ingen tid alls inomhus. Lösa föremål får sina nya
    // kroppar; stämmer inte antalet byggs allt om som vanligt.
    let reused = false;
    if (this.levelGroup && this.level && this._builtDef === this.levelDef && this._builtKey === key) {
      const lvl = buildLevel({ scene: null, world: this.world, RAPIER: this.RAPIER, level: L });
      if (lvl.props.length === this.level.props.length) {
        lvl.props.forEach((pr, i) => { pr.mesh = this.level.props[i].mesh; if (pr.mesh) pr.mesh.visible = true; });
        lvl.trackGroup = this.level.trackGroup;
        this.level = lvl;
        reused = true;
      } else {
        this.world.free();
        this.world = createWorld(this.RAPIER);
      }
    }
    if (!reused) {
      if (this.levelGroup) { this.scene.remove(this.levelGroup); later(this.levelGroup); }
      this.levelGroup = new THREE.Group();
      this.scene.add(this.levelGroup);
      this.level = buildLevel({ scene: this.levelGroup, world: this.world, RAPIER: this.RAPIER, level: L });
      this.scene.background?.isTexture && this.scene.background.dispose();
      this.scene.background = L.skyGradient ? makeSkyTexture(L.skyGradient) : new THREE.Color(L.sky);
      this.scene.fog = new THREE.Fog(L.fog.color ?? L.sky, L.fog.near, L.fog.far);
      // Himmelskupol med moln och sol (utomhusbanor som ber om det)
      this.sky = L.skyDome ? makeSkyDome({ haze: L.fog.color ?? L.sky, ...L.skyDome }, L.lighting?.sun?.offset, L.lighting?.sun?.color) : null;
      if (this.sky) this.levelGroup.add(this.sky);
      applyLighting(this, L.lighting || {});
      this.post.setLook(L.look || {});
      this._builtDef = this.levelDef;
      this._builtKey = key;
      this._gfxNoUp = false; // ny bana: grafiknivån får prövas uppåt igen
    }
    this.reusedLevel = reused; // för felsökning och mätning
    this.track = this.level.track;
    this.trackGroup = this.level.trackGroup;
    this.raceGroup = new THREE.Group();
    this.scene.add(this.raceGroup);

    this.skids = new Skidmarks(this.raceGroup);
    this.dust = new Dust(this.raceGroup, this.levelDef.dust ?? DUST[this.levelDef.id] ?? 0xcfcfcf);
    this.juice.build(this.raceGroup);
    const mode = this.opts.mode;
    const quiet = mode === 'demo' || mode === 'showroom';
    const stunt = mode === 'stunt'; // fri körning: inga varv, ingen nedräkning
    const laps = mode === 'demo' ? 99 : stunt ? 1e6 : this.opts.laps ?? this.levelDef.laps;
    this.race = new Race(this.track, { laps, events: quiet || stunt ? null : this.events, intro: quiet || stunt ? 0 : this.introTime ?? 3.5, countdown: quiet || stunt ? 0.01 : 3 });
    const gc = this.track.gridSlot(3);
    this.gridCenter = new THREE.Vector3(this.track.poseAt(gc.index, 0).x, gc.y, this.track.poseAt(gc.index, 0).z);

    // Startfält: datorförarna först, spelaren sist (som i mästerskapet)
    this.carId = carId;
    this.cars = [];
    const solo = mode === 'timetrial' || mode === 'showroom' || stunt;
    // Två spelare (delad skärm): plats för spelare 2 i fältet
    const two = mode === 'race' && this.opts.players === 2;
    // Rivalduell: en enda motståndare. Annars det vanliga fältet.
    const field = solo ? [] : this.opts.rival ? [rivalEntry(this.opts.rival, CARS[carId])] : buildField(CARS[carId], mode === 'demo' ? 7 : two ? Math.min(6, this.opponents) : this.opponents, this.difficulty);
    field.forEach((f, slot) => {
      const g = this.track.gridSlot(slot);
      const v = new Vehicle(this.world, this.RAPIER, f.def, { ...g, y: g.y + 0.2 });
      v.baseTopMul = f.topMul;
      const ai = new AiDriver(this.track, { skill: f.skill, lane: f.lane });
      this._addCar(v, ai, f.name, false);
    });
    this.p2 = null;
    if (two) {
      const g2 = this.track.gridSlot(field.length);
      const def2 = CARS[this.opts.carId2] || CARS[carId];
      const v2 = new Vehicle(this.world, this.RAPIER, def2, { ...g2, y: g2.y + 0.2 });
      v2.helper = this.assist;
      this.p2 = this._addCar(v2, null, 'Spelare 2', true);
    }
    const g = stunt ? { y: 0, ...this.levelDef.stunt.spawns[0] } : this.track.gridSlot(field.length + (two ? 1 : 0));
    this.player = new Vehicle(this.world, this.RAPIER, CARS[carId], { ...g, y: g.y + 0.2 });
    this.player.helper = mode === 'demo' ? 0 : this.assist;
    // I demoläget kör datorn även "spelarens" bil
    const pc = this._addCar(this.player, mode === 'demo' ? new AiDriver(this.track, { skill: 0.95 }) : null, two ? 'Spelare 1' : 'Du', mode !== 'demo');
    this.p1 = pc;
    this.playerModel = pc.model;
    this.racer = pc.racer;
    this.vehicles = this.cars.map((c) => c.vehicle);
    this.weapons = new WeaponSystem({ scene: this.raceGroup, world: this.world, RAPIER: this.RAPIER, track: this.track, race: this.race, cars: this.cars, events: quiet ? null : this.events, enabled: this.opts.weapons && mode !== 'timetrial' && mode !== 'showroom' && !stunt });
    // Stuntbonus och turbomätare bara i vanliga lopp, så att tidskörningens rekord förblir jämförbara
    this.bonus = mode === 'race' ? new StuntBonus({ cars: this.cars, race: this.race, track: this.track, events: this.events }) : null;
    this.hud.setBonus?.(!!this.bonus);
    // Minikarta i lopp och tidskörning (inte i stuntarenan, demon eller bilvalet)
    this.mapMode = mode === 'race' || mode === 'timetrial';
    if (this.mapMode) this.minimap.setTrack(this.track);
    this.minimap.setVisible(this.mapMode && this.mapOn);
    // Spola tillbaka: spelarnas bilar i lopp och tidskörning (klockan går, så rekorden förblir ärliga)
    // Ingen spolning i tidskörning: den spelades in i spöket (som då åkte baklänges) och gjorde rekorden ojämförbara
    this.rewind = this.mapMode && mode !== 'timetrial' ? new Rewind({ cars: [this.p1, this.p2].filter(Boolean), race: this.race, events: this.events }) : null;
    this.hud.setRewind?.(this.rewind ? this.p1.rewind.uses : -1);
    this.ghost = mode === 'timetrial' ? new Ghost(this) : null;
    // --- Repris: spela in varje lopp och tidskörning ---
    if (this.replay) { this.replay.onEnd = null; this.replay.dispose(); }
    this.replaying = false;
    this.replay = mode === 'race' || mode === 'timetrial' ? new Replay(this) : null;
    // --- slut repris ---
    this.director = { car: this.cars[0], t: 0, kind: 'chase', spot: null };
    this.hud.setVisible(!quiet);
    this.startFx = quiet || stunt ? null : new StartFx(this.raceGroup, this.track);
    if (this.race.state === 'intro') {
      // Infokort före loppet
      const info = this.raceInfo || {};
      this.hud.showInfo({
        mode: info.mode || (mode === 'timetrial' ? 'Tidskörning' : 'Enkelt lopp'),
        stage: info.stage, track: L.name,
        length: `${Math.round(this.track.length)} m`, laps: laps,
        keys: 'WASD eller pilar · Mellanslag skjuter · H visar alla tangenter',
        ghost: mode === 'timetrial' ? (this.ghost?.bestTime != null ? `ditt bästa varv, ${formatTime(this.ghost.bestTime)}` : 'inget än, ditt bästa varv blir ett spöke att köra mot') : null,
      }, this.race.introLen);
      this.raceInfo = null;
    }
    // --- Stuntläge: stjärnor, HUD-klass ---
    this.stunt = stunt ? new StuntSession({ level: this.levelDef, scene: this.raceGroup, events: this.events }) : null;
    document.body.classList.toggle('stunt-mode', stunt);
    if (stunt) this.hud.message(`${this.levelDef.name} · ★ ${this.stunt.count}/${this.stunt.total}`, { time: 3 });
    // Hjälprutan: länge första loppet, kort sedan (H visar den igen). Tiden räknas från att svepet är slut.
    if (!quiet) this.hud.showHelp(this.helpLong ?? true ? 12 : 4);
    this.helpLong = false;
    this.wrongT = 0;

    this.camera.fov = BASE_FOV; // ny kamera utgår alltid från grund-FOV
    const groundAt = this.track.ground?.heightAt ?? null;
    this.chase = new ChaseCamera(this.camera, this.world, this.RAPIER, groundAt);
    this.chase.tune = L.camera ?? null; // banan kan vilja ha kameran lägre och närmare
    this.chase.mode = this.cameraMode ?? 0; // kameraläget följer med mellan loppen (menyn sparar det)
    // Spelare 2 får en egen kamera och en egen följekamera (nedre halvan)
    this.camera2 ||= new THREE.PerspectiveCamera(BASE_FOV, 1, 0.03, 200);
    this.camera2.fov = BASE_FOV;
    this.chase2 = this.p2 ? new ChaseCamera(this.camera2, this.world, this.RAPIER, groundAt) : null;
    for (const c of [this.chase, this.chase2]) if (c) c.room = this.level?.level?.indoor ?? null;
    document.body.classList.toggle('split', !!this.p2);
    if (!this.p2) { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); }
    this.hud.setSplit?.(!!this.p2);
    this.lastLap = 1;
    this.acc = 0;
    this.broken = new Set(); // kringdelar som kastat och stängts av i det här loppet
    // Shaders kompileras i förväg och parallellt, annars hackar de första
    // sekunderna av loppet medan varje nytt material kompileras
    const warm = this.weapons.warmUp();
    warm?.show();
    // Förkompileringen ska ge samma shadervarianter som den riktiga ritningen. Bilden
    // går via efterbehandlingens buffert (linjär färgrymd), inte rakt till skärmen, och
    // utan bufferten aktiv kompilerades fel varianter: första bilden och första skottet
    // fick kompilera om allt ändå.
    this.renderer.setRenderTarget(this.post.composer.writeBuffer);
    this._compiling = this.renderer.compileAsync?.(this.scene, this.camera).catch(() => {}) ?? null;
    this.renderer.setRenderTarget(null);
    warm?.hide();
    // Grafikkortet bygger sina ritprogram först vid första riktiga ritningen. Den ska ske
    // i en extra ritning med projektilerna synliga (render()), så snart förkompileringen är klar.
    this._warm = warm ? { warm, ready: !this._compiling } : null;
    this._compiling?.then(() => { if (this._warm?.warm === warm) this._warm.ready = true; });
    Promise.all([prevCompiling, this._compiling]).then(() => { for (const g of olds) disposeGroup(g, this.scene); });
  }

  // Ett fel i en kringdel (vapnen, bonusen, spöket, reprisen, stuntläget) ska
  // inte frysa loppet: delen stängs av för resten av loppet, felet loggas och
  // HUD:en säger till. Fysiken och bilarna skyddas inte, utan dem finns inget lopp.
  _guard(key, fn) {
    this.broken ??= new Set();
    if (this.broken.has(key)) return;
    try { fn(); } catch (err) {
      this.broken.add(key);
      console.error(`${key} kastade och stängs av för resten av loppet:`, err);
      this.hud.message(`${key} stängdes av efter ett fel`, { warn: true, time: 3 });
    }
  }

  _addCar(vehicle, ai, name, isPlayer) {
    const model = new CarModel(vehicle);
    markCar(model.root);
    this.raceGroup.add(model.root);
    const racer = this.race.addRacer(vehicle, { name, isPlayer });
    const car = { vehicle, model, ai, racer };
    this.cars.push(car);
    return car;
  }

  restart(carId = this.carId) {
    this._buildWorld(carId);
  }

  nextLevel() {
    const i = this.levels.indexOf(this.levelDef);
    this.levelDef = this.levels[(i + 1) % this.levels.length];
    this._buildWorld(this.carId);
    this.hud.message(this.levelDef.name, { time: 1.4 });
  }

  reposition(car = this.cars[this.cars.length - 1], here = false) {
    // --- Stuntläge: F vänder bilen där den är, R (och ramlat ut) närmaste startpunkt ---
    if (this.stunt && here) car.vehicle.flip();
    const p = this.stunt ? (here ? null : this.stunt.respawnPose(car.vehicle.position)) : here ? this.race.roadPoseNear(car.racer) : this.race.respawnPose(car.racer);
    if (p) car.vehicle.place({ ...p, y: p.y + 0.2 });
    this.race.resyncRacer(car.racer);
    this.rewind?.clear(car);
    car.ai?.reset();
    if (car.vehicle === this.player) this.chase.snap = true;
    if (this.p2 && car === this.p2) this.chase2.snap = true;
    this.events.emit('respawn', { car });
  }

  // Ett fysiksteg för alla bilar
  step(controlsOverride) {
    if (this.mode === 'showroom') { this.player.update(STEP, { throttle: 0, steer: 0 }); this.world.step(); this.player.snapshot(); return; }
    const go = this.race.canDrive;
    const playerDone = this.race.state === 'finished';
    const c = controlsOverride || this.input.controls(this.p2 ? 'p1' : 'all');
    const c2 = this.p2 ? this.input.controls('p2') : null;
    this._guard('Vapnen', () => this.weapons.update(STEP));
    const lead = this.racer.progress;
    const rubber = !playerDone; // ingen ikapphämtning när spelaren gått i mål
    for (const car of this.cars) {
      const v = car.vehicle;
      if (car.ai) {
        // Ikapphämtning: långt efter spelaren → lite snabbare, långt före → lite lugnare
        car.ai.catchup = rubber && !car.racer.finished ? Math.max(-1, Math.min(1, (lead - car.racer.progress) / 40)) : 0;
        v.update(STEP, go ? car.ai.controls(v, STEP, this.vehicles) : { throttle: 0, steer: 0 });
      } else {
        // Spelarnas körhjälp: bromshjälp och rakstyrning (inte i stuntarenan, där finns ingen bana att följa)
        const cc = this.stunt ? (car === this.p2 ? c2 : c) : helpControls(car === this.p2 ? c2 : c, v, car.racer, this.track, this.assist);
        v.update(STEP, go && !playerDone && !car.racer.finished && !car.rewinding ? cc : { throttle: 0, steer: cc.steer });
      }
    }
    // Hastighet före steget, för att känna igen krockar
    for (const car of this.cars) { const lv = car.vehicle.body.linvel(); (car.vPrev ||= new THREE.Vector3()).set(lv.x, lv.y, lv.z); }
    this.world.step();
    this._guard('Spola tillbaka', () => this.rewind?.step(STEP));
    for (const car of this.cars) {
      const v = car.vehicle;
      v.snapshot();
      const lv = v.body.linvel();
      const dv = Math.hypot(lv.x - car.vPrev.x, lv.y - car.vPrev.y, lv.z - car.vPrev.z);
      // Mer hastighetsändring än motor och grepp ger på ett steg = krock eller landning
      if (dv > 0.9 && (car.impactCool || 0) <= 0) {
        car.impactCool = 0.15;
        this.events.emit(v.grounded && v.airTime === 0 && car.vPrev.y < -1.5 ? 'land' : 'impact', { car, pos: v.currPos.clone(), strength: dv / 1 });
        if (dv > 1.6) this.dust.burst(v.currPos, Math.min(3, dv / 2)); // dammoln vid hård landning/krock
      }
      if (car.impactCool > 0) car.impactCool -= STEP;
    }
    this.race.update(STEP);
    // Fel håll: en signal när det börjar och sedan varannan sekund, så att man hör det utan att läsa
    if (this.racer.wrongWay && !this.racer.finished && !this.stunt) { if ((this.wrongT -= STEP) <= 0) { this.events.emit('wrongWay'); this.wrongT = 2; } } else this.wrongT = 0;
    this._guard('Stuntbonusen', () => this.bonus?.step(STEP));
    this._guard('Spökbilen', () => this.ghost?.step());
    this._guard('Reprisen', () => this.replay?.record(STEP));
    // --- Stuntläge: loopstyrning och stjärnor (inget "fel håll" i en arena) ---
    if (this.stunt) { this._guard('Stuntläget', () => this.stunt.step(STEP, this.player)); this.racer.wrongWay = false; }

    // Ramlat ut ur världen, eller datorförare som fastnat: tillbaka på banan
    for (const car of this.cars) {
      const p = car.vehicle.position;
      // Gränsen räknas från marken på platsen: en bana med en sänka under -2 m ska inte teleportera bilar som kör rätt
      const floor = this.track.ground ? this.track.ground.heightAt(p.x, p.z) : 0;
      const out = !Number.isFinite(p.x + p.y + p.z) || p.y < floor - 2 || Math.abs(p.x) > this.level.half || Math.abs(p.z) > this.level.half;
      if (out || car.racer.fell || (car.ai && car.racer.stuckTime > 4)) this.reposition(car);
    }
  }

  handleActions() {
    const acts = this.input.actions().filter((a) => !(this.onAction && this.onAction(a)));
    if (this.mode === 'demo' || this.mode === 'showroom') return;
    // Introsvepet hoppas över med valfri knapp eller gas
    if (this.race.state === 'intro' && (acts.length || this.input.controls().throttle > 0)) {
      this.race.skipIntro();
      if (acts.includes('fire')) acts.splice(acts.indexOf('fire'), 1);
    }
    for (const a of acts) {
      if (a === 'reposition') this.reposition(this.p1);
      else if (a === 'flip') this.reposition(this.p1, true); // F: mitt på vägen här, i färdriktningen
      else if (a === 'camera') { const name = this.chase.next(); this.cameraMode = this.chase.mode; this.events.emit('camera', { mode: this.cameraMode, name }); this.hud.message(`Kamera: ${name}`, { time: 1 }); }
      else if (a === 'restart') this.restart();
      else if (a === 'level') this.nextLevel();
      else if (a === 'fire' && !this.paused) this.weapons.fire(this.p1 || this.cars[this.cars.length - 1]);
      else if (a === 'fire2' && this.p2 && !this.paused) this.weapons.fire(this.p2);
      else if (a === 'boost' && !this.paused) this.bonus?.boost(this.p1);
      else if (a === 'boost2' && this.p2 && !this.paused) this.bonus?.boost(this.p2);
      else if ((a === 'rewind' || a === 'rewind2') && !this.paused) this.rewind?.start(a === 'rewind' ? this.p1 : this.p2);
      else if (a === 'flip2' && this.p2) this.reposition(this.p2, true);
      else if (a === 'reposition2' && this.p2) this.reposition(this.p2);
      else if (a === 'help') this.hud.toggleHelp();
      else if (a === 'map' && this.mapMode) this.hud.message(`Karta: ${(this.mapOn = this.minimap.toggle()) ? 'på' : 'av'}`, { time: 1 });
      else if (a.startsWith('car')) {
        const id = ['rasket', 'glidaren', 'raketen'][+a.slice(3) - 1]; // snabbval: Rookie, Advanced, Pro
        if (id) { this.restart(id); this.hud.message(`${CARS[id].name} · ${CARS[id].cls}`, { time: 1.4 }); }
      } else if (a === 'pause') {
        this.paused = !this.paused;
        this.hud.message(this.paused ? 'PAUS' : '', { time: this.paused ? 1e9 : 0.01 });
      }
    }
  }

  frame() {
    this.frames++;
    const raw = this.clock.getDelta();
    let dt = Math.min(raw, 0.1);
    // --- Repris: ingen fysik, bara uppspelning ---
    if (this.replaying) { this.input.actions(); this.render(dt); return; }
    // --- slut repris ---
    this.handleActions();
    dt = this.paused ? 0 : this.juice.time(dt);
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < MAX_STEPS_PER_FRAME) {
      this.step();
      this.acc -= STEP;
      n++;
    }
    if (n === MAX_STEPS_PER_FRAME) this.acc = 0;
    this._autoGfx(raw, n === MAX_STEPS_PER_FRAME);
    this.render(dt, this.acc / STEP);
  }

  render(dt, alpha = 1) {
    if (this.replaying) {
      this.replay.render(dt);
      if (this.replay?.background) this.menu?.tick(); // menyn ligger ovanpå och ska leva (handkontrollen läses där)
      return;
    }
    if (this._warm?.ready) {
      // Uppvärmningsritningen (se setup): en gång per bana, i bufferten, med projektilerna synliga
      const { warm } = this._warm;
      this._warm = null;
      warm.show();
      this.renderer.setRenderTarget(this.post.composer.writeBuffer);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      warm.hide();
    }
    for (const car of this.cars) {
      car.model.update(alpha, dt);
      this.skids.update(car.vehicle);
      this.dust.fromCar(car.vehicle, dt);
    }
    for (const pr of this.level.props) {
      const t = pr.body.translation(), r = pr.body.rotation();
      pr.mesh.position.set(t.x, t.y, t.z);
      pr.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
    this.trackGroup?.userData.animate?.(this.clock.elapsedTime);
    this.sky?.userData.tick(this.clock.elapsedTime);
    this.levelGroup.userData.tick?.(this.clock.elapsedTime, this); // vind och annat som lever i miljön
    this.post.setSpeed(Math.abs(this.player.speed) / this.player.def.topSpeed);
    this.weapons.lowFx = this.gfxTier >= 2; // enkel grafik ger glesare vapeneffekter
    this.weapons.render(dt);
    this.skids.flush();
    this.dust.update(dt);
    this.juice.update(dt);

    this.ghost?.render(alpha);
    this.startFx?.update(dt, this.race);
    const focus = this.mode === 'demo' ? this._direct(dt) : this.cars[this.cars.length - 1];
    const root = focus.model.root;
    const rs = this.race.state;
    if (!(this.mode === 'demo' && this.director.kind === 'trackside')) {
      this.chase.update(dt, root.position, root.quaternion, focus.vehicle.body.linvel(), focus.vehicle.speed, focus.vehicle.def.topSpeed, {
        phase: this.mode === 'showroom' ? 'finish' : rs === 'intro' ? 'intro' : rs === 'finished' ? 'finish' : 'race',
        introLeft: this.race.intro, introLen: this.race.introLen, gridCenter: this.gridCenter,
      });
    }

    this.camera.updateMatrixWorld();
    this.post.setFocus(root.position);

    // Skuggkameran följer bilen så skuggorna blir skarpa
    const sunAt = this.sunAt ?? root.position;
    this.sun.target.position.copy(sunAt);
    if (this.carLamp?.parent) this.carLamp.position.set(root.position.x, root.position.y + 1.1, root.position.z);
    this.sun.position.copy(sunAt).add(this.sunOffset);

    if (this.racer.lap !== this.lastLap) {
      this.lastLap = this.racer.lap;
      if (this.racer.lap === this.race.laps && !this.racer.finished) this.hud.message('SISTA VARVET!', { time: 2 });
    }
    this.hud.update(dt, { race: this.race, racer: this.racer, vehicle: this.player, racers: this.race.racers });
    this.hud.setDevice(this.input.lastDevice);
    if (this.bonus) this.hud.bonus(dt, this.p1.stunt, this.racer.fx.boost > 0);
    if (this.mapMode && this.mapOn) this.minimap.update(dt, this.cars.map((c) => ({ x: c.model.root.position.x, z: c.model.root.position.z, color: carColor(c), me: c === this.p1, p2: c === this.p2, frac: (c === this.p1 || c === this.p2) && c.racer.trackIndex >= 0 ? c.racer.trackIndex / this.track.N : null })));
    if (this.stunt) { this.stunt.render(dt, this.clock.elapsedTime); this.hud.stunt({ count: this.stunt.count, total: this.stunt.total, time: this.stunt.time }); }
    this.menu?.tick();
    if (this.p2 && !this.replaying) return this._renderSplit(dt);
    this.post.render(this.scene, this.camera);
  }

  _renderSplit(dt) { renderSplit(this, dt); }
  _direct(dt) { return direct(this, dt); }

  // --- Repris -------------------------------------------------------------------
  // Spela upp det senaste loppet. onEnd anropas när reprisen avslutas
  // (Esc/Enter eller slutet av inspelningen). Fysiken står still under tiden.
  get canReplay() { return !!this.replay && this.replay.frames > 1; }

  // opts.background: reprisen rullar bakom resultatskärmen (menyn har tangenterna)
  startReplay(onEnd, opts = {}) {
    if (this.replaying && this.replay?.background) this.replay.end(); // bakgrundsreprisen ger plats åt den riktiga
    if (!this.canReplay || this.replaying) return false;
    this.replaying = true;
    if (!this.replay.begin(() => { this.replaying = false; this.acc = 0; this.clock.getDelta(); onEnd?.(); }, opts)) { this.replaying = false; return false; }
    return true;
  }

  stopReplay() { if (this.replaying) this.replay.end(); }
  // --- slut repris ---

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.post.setSize(window.innerWidth, window.innerHeight);
    if (!this.p2) { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); }
  }

  // Första bilden ritas först när förkompileringen är klar (eller efter högst fyra
  // sekunder): annars kompilerades alla shaders synkront i första bildrutan och sidan
  // stod svart i ett par sekunder efter "laddar". onFirstFrame körs när bilden finns.
  run(onFirstFrame) {
    const ready = Promise.race([this._compiling ?? Promise.resolve(), new Promise((r) => setTimeout(r, 4000))]);
    ready.then(() => {
      this.clock.getDelta(); // tiden under förkompileringen ska inte bli ett jättesteg
      const loop = () => { requestAnimationFrame(loop); this.frame(); };
      loop();
      onFirstFrame?.();
    });
  }
}
