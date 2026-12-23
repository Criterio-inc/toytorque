import {
  HoodBatch, makeGround, addTrackSurfaces, addTrackPaint, addTrackSidewalks, addStreet, addStreetPaint,
  addHouse as houseAt, addOpenGarage as garageAt, addTree as treeAt, addHedge as hedgeAt, addPicketFence,
  addLamp as lampAt, addMailbox as mailboxAt, addHydrant as hydrantAt, addBin as binAt, addBarricade as barricadeAt,
  addBrickStack as bricksAt, addCar as carAt, addIsland as islandAt, addFarHouse,
  addFarTrees, addLooseBall, addPlankFence, addCone, addBoomGate, addBooth, addDigger, addDirtPatch,
  addDirtPile, addTunnel, addTrackCurb, fitShortcutOpenings, setHoodGround, lifted, groundY, VERGE, WALK, rng,
} from './hoodArt.js';
import { growHoodLawn } from './hoodGrowth.js';
import { hillsAt } from './terrain.js';
import { cartonWall, canPyramid, coneRow } from './stacks.js';
import { addSewerPipe } from './playground.js';

// ---------------------------------------------------------------------------
// Nivå: Kvarteret. Amerikanskt villakvarter en solig eftermiddag i riktig
// skala (meter). Kvarteret ligger i en sluttning: Maple Street och bakgatan
// nere i dalen, norra halvan uppe på en platå. Start vid en rödvit bom bredvid
// en byggplats med en stor grävmaskin, plankrampen över ett grävt dike och
// jordtunneln genom byggkullen på Maple Street, den branta backen uppför Oak
// Avenue, rondellen på kullen, Elm Street, nerför den branta bakgården och
// bakgatan mellan plankstaketen.
// Två genvägar: genom ett garage och ut på baksidan (förbi rondellen) och
// längs grusgången mellan plankstaketen till en uppfart (förbi hörnet vid
// West Street).
// ---------------------------------------------------------------------------

const MAPLE = -40; // södra gatans z
const OAK = 44; // östra gatans x
const ELM = 28; // norra gatans z
const WEST = -44; // västra gatans x
const ALLEY = -14; // bakgatans z
const YARD = -8; // genvägens x (uppfart, garage, bakgård)
const RB = { x: OAK, z: 22, r: 8.5 }; // rondellen
const GARAGE = { z0: 9.4, z1: 16 }; // genomfartsgaraget (bak, fram)
const START_X = -6; // startlinjen på Maple Street
const TRENCH = { x0: 10.5, x1: 11.7 }; // diket på Maple Street (plankrampens krön)
const TUNNEL = { x0: 22, x1: 34 }; // jordtunneln genom byggkullen på Maple Street
const SITE = { x0: -16, x1: 19, z0: -58, z1: MAPLE - 2.6 }; // byggplatsen norr om Maple
// Avloppsröret på byggplatsen: in strax efter bommen, genom röret och ut igen före plankrampen
const PIPE = { in0: -6.2, in1: -2.6, out0: 2.2, out1: 4.4, x: 0, z: MAPLE - 3.85, len: 3.6 };
const MOUND = { x0: 17, x1: 38, z: MAPLE, dz: 11 }; // byggkullen över Maple Street
// Genvägarna: grusgången (bakgatan → Maple) och garaget (Oak → Elm)
const GRAVEL = { from: [-20, ALLEY], via: [[-29, -18.5], [-34.5, -25.5], [-33.5, -33]], to: [-19, MAPLE] };
const DRIVE = { from: [OAK, 4], via: [[43, 10], [38, 16], [29, 23.5]], to: [20, ELM] };

// Marken: platån i norr och kullen med rondellen och garagetomten. Backen på
// Oak Avenue och bakgården är platåns södra slänt (z -12,5 till 5,5, högst 28 %).
const HILLS = [
  { terrace: true, x: 0, z: 37.75, ax: 85, az: 50.25, ex: 20, ez: 18, h: 3.2 },
  { terrace: true, x: 44, z: 21, ax: 20, az: 15, ex: 6, ez: 9, h: 1.0 },
];

const rbv = (deg) => ({ x: RB.x + Math.cos((deg * Math.PI) / 180) * RB.r, z: RB.z + Math.sin((deg * Math.PI) / 180) * RB.r, r: 6 });

export const kvarteret = {
  id: 'kvarteret',
  name: 'Kvarteret',
  layout: 3, // kuperad sedan 2026-11-23: äldre spökbilar gäller inte
  laps: 3,
  sky: 0x9fcdf2,
  skyGradient: [0x4a86c8, 0xc4dcec, 0xe9e8dc],
  fog: { near: 45, far: 210, color: 0xd9dcd6 },
  lighting: {
    // Låg eftermiddagssol: långa skuggor från träd och hus över vägen
    sun: { color: 0xffdcaa, intensity: 5,  offset: [-24, 15, 13] },
    hemi: { sky: 0xd6d8d8, ground: 0x7a7058, intensity: 1.15 },
    exposure: 0.94,
    envIntensity: 0.6,
    envFromSky: true,
    shadow: { range: 24, size: 3072 },
  },
  skyDome: { top: 0x3a78c0, horizon: 0xc9dbe6, cloud: 0xfffaf0, cloudShade: 0x8fa6c6, coverage: 0.46 },
  look: { ao: 0, contrast: 1.08, saturation: 1.05, warmth: 0.02, bloom: 0.26 },
  floor: { size: 180 },

  // covered: gatorna har egen asfalt, betong och jord ovanpå hela vägen (addTrackSurfaces)
  trackTheme: { covered: true, road: '#505154', roadRough: 0.92, side: 0xa58358, pillar: 0x8a6b45, barrierA: 0xc9c6bf, barrierB: 0xbfbcb4 },

  track: {
    scale: 1,
    roadHalf: 2.0,
    spacing: 0.6,
    checkpoints: 18,
    barrierHeight: 0.15,
    barrierThick: 0.25,
    start: { x: START_X, z: MAPLE },
    // Maple Street österut, uppför backen på Oak Avenue, moturs i rondellen,
    // västerut på Elm Street, ner genom garaget och bakgården, bakgatan
    // västerut och West Street tillbaka ner till Maple.
    corners: [
      { x: OAK, z: MAPLE, r: 9 },
      { x: OAK, z: 11, r: 6 },
      rbv(-20), rbv(35), rbv(90), rbv(145),
      { x: YARD, z: ELM, r: 6 },
      { x: YARD, z: ALLEY, r: 6 },
      { x: WEST, z: ALLEY, r: 7 },
      { x: WEST, z: MAPLE, r: 9 },
    ],
    elevation: [
      // Plankrampen över diket på Maple Street: rak ramp upp till krönet och
      // brant ner (bilarna lyfter över krönet utan att kunna ramla ner i diket;
      // ett glapp här, mitt i startklungan, gav kedjekrascher)
      { at: [1, MAPLE], y: 0 },
      { at: [4, MAPLE], y: 0.05 },
      { at: [TRENCH.x0, MAPLE], y: 0.45, linear: true },
      { at: [TRENCH.x1 + 1.8, MAPLE], y: 0.12, linear: true },
      { at: [16.5, MAPLE], y: 0 },
      // Kullen på Elm Street: en låg och lång plywoodpuckel. Den ligger en bit
      // väster om garagegenvägens påfart, eftersom bilarna kommer nerför kullen
      // därifrån och kastades av vägen när puckeln låg tätt inpå.
      { at: [15, ELM], y: 0 },
      { at: [8.5, ELM], y: 0.45 },
      { at: [2, ELM], y: 0 },
    ],
    // Båda hörnen nere på Maple Street är doserade plywoodvallar
    bank: [{ at: [WEST, MAPLE], deg: 14, fade: 6 }, { at: [OAK, MAPLE], deg: 14, fade: 6 }],
    terrain: { hills: HILLS, blend: 3 },
    // Öppen bana: ingen kantsten som stoppar bilarna, bara en låg rundad
    // kantsten (ritad) och gräsremsor, trottoarer och trädgårdar intill.
    // Den doserade hörnvallen sluttar ner mot marken.
    freeRoam: true,
    embank: [{ from: [WEST, -27], to: [-30, MAPLE], slope: 2.5 }],
    // Breda kontrollpunkter: den som genar över en gräsmatta räknas ändå
    checkpointHalf: 9,
    shortcuts: [
      // Grusgången: av bakgatan, mellan plankstaketen och ut över en plankramp
      // på en uppfart till Maple Street
      {
        ...GRAVEL, r: 5, roadHalf: 1.8, ai: 0.35,
        elevation: [
          { at: [-31.6, -34], y: 0 },
          { at: [-29.2, -35.1], y: 0.3, linear: true },
          { at: [-27.3, -36], y: 0.3 },
          { at: [-24.8, -37.2], y: 0, linear: true },
        ],
      },
      // Garaget: in från Oak Avenue, genom garaget, över bakgården till Elm Street
      // Den följer marken uppe på kullen, så att garaget står på vägen. Inga
      // kantstenar: i slänten svävade de över marken och bilar kilade in sig
      // under dem. Plankstaketen avgränsar genvägen.
      // Datorförarna saktar in vid krönet: i full fart lättade de snabbaste bilarna i
      // bakgårdens backe, flög över svängen och fastnade bakom häcken vid Elm Street.
      { ...DRIVE, r: 7, roadHalf: 1.8, ai: 0.4, aiSlow: [{ at: [40, 13.5], r: 2.5, speed: +(globalThis.process?.env.KA ?? 9) }, { at: [29, 23], r: 4, speed: +(globalThis.process?.env.KS ?? 9.5) }], followGround: true, freeRoam: true },
    ],
  },

  statics: [],
  // Saker att köra rakt igenom: flyttkartonger på Maple Street, koner vid bygget, burkar på Elm Street
  props: [
    // Vid sidan av körlinjen: den som vill kör rakt igenom, den som siktar på tid kör förbi
    ...coneRow(0.436, { lateral: 1.45, count: 5, gap: 0.8 }),
    // En badboll som studsar fram och tillbaka över gatan
    { kind: 'bigball', at: 0.762, along: 3, lateral: 1.5, color: 0xff5a4a, roll: { period: 7, speed: 3 } },
    // Efter garagegenvägens utfart: mitt i den tvärstannade den som kom därifrån
    ...canPyramid(0.515, { lateral: -1.2, base: 4 }),
    ...cartonWall(0.757, { lateral: -1.25, across: 4, layers: 2 }),
  ],

  // Banan har en kvällsvariant (level/evening.js), väljs med ◀▶ i banvalet.
  // Gräs och jord sväljer ljus, så skymningen är ljusare än grundvärdena.
  evening: {
    look: { ao: 0.5 },
    lighting: { sun: { color: 0xffa76a, intensity: 2.6, offset: [-30, 8, 12] }, hemi: { sky: 0x8d9fe0, ground: 0x4a4648, intensity: 1.6 }, exposure: 1.2 },
  },
  environment({ scene, world, RAPIER, track }) {
    return buildHood({ scene, world, RAPIER, track, night: !!this.night });
  },
};

// Gator utanför banan (fortsättningar i korsningarna och tvärgator).
// fromTrack: gatan börjar i ett banhörn och spärras av där.
const ARMS = [
  { a: [OAK, MAPLE], b: [130, MAPLE], fromTrack: true },
  { a: [OAK, MAPLE], b: [OAK, -130], fromTrack: true },
  { a: [WEST, MAPLE], b: [-130, MAPLE], fromTrack: true },
  { a: [WEST, MAPLE], b: [WEST, -130], fromTrack: true },
  { a: [WEST, ALLEY], b: [WEST, 130], fromTrack: true },
  { a: [YARD, ELM], b: [-130, ELM], fromTrack: true },
  { a: [OAK, RB.z + 7], b: [OAK, 130], fromTrack: true },
  { a: [RB.x + 7, RB.z], b: [130, RB.z], fromTrack: true },
];
// Gatulinjer som har hus längs sig: [a, b, sidor]
const FRONTAGE = [
  { a: [-100, MAPLE], b: [100, MAPLE] },
  { a: [OAK, -100], b: [OAK, RB.z - 9] },
  { a: [OAK, RB.z + 10], b: [OAK, 100] },
  { a: [RB.x + 10, RB.z], b: [100, RB.z] },
  { a: [-100, ELM], b: [RB.x - 9, ELM] },
  { a: [WEST, -100], b: [WEST, 100] },
];

// Saker som står på marken lyfts till markens höjd där de står
const onGround = (fn) => (B, world, RAPIER, o) => lifted(o.y ?? groundY(o.x, o.z), () => fn(B, world, RAPIER, o));
const addHouse = onGround(houseAt), addOpenGarage = onGround(garageAt), addTree = onGround(treeAt);
const addHedge = onGround(hedgeAt), addLamp = onGround(lampAt), addMailbox = onGround(mailboxAt);
const addHydrant = onGround(hydrantAt), addBin = onGround(binAt), addBarricade = onGround(barricadeAt);
const addBrickStack = onGround(bricksAt), addCar = onGround(carAt), addIsland = onGround(islandAt);
// Vägpunkt som ligger över marken (puckel eller ramp), inte bara uppe på en kulle
const raised = (p) => p.y - hillsAt(HILLS, p.x, p.z) > 0.1;

function buildHood(opts) {
  setHoodGround(opts.track.ground);
  try { return buildStreets(opts); } finally { setHoodGround(null); }
}

function buildStreets({ scene, world, RAPIER, track, night = false }) {
  const B = scene ? new HoodBatch() : null;
  if (B) B.night = night; // kvällsvarianten tänder lyktorna
  const r = rng(2024);
  const { roadHalf } = track;
  const curbOut = roadHalf + track.barrier.thick;
  const near = (x, z) => Math.sqrt(track.nearest(x, z).d2);
  // Avstånd från datorförarnas ideallinje: brevlådor och avspärrningar står
  // inte där linjen går ut över gräsremsan, annars fastnar bilarna i dem
  const fromLine = (x, z) => { const q = track.nearest(x, z); return Math.abs(q.lateral - track.line[q.index]); };
  const scs = track.shortcuts || [];
  const scDist = (x, z) => { let d = Infinity; for (const sc of scs) d = Math.min(d, Math.sqrt(sc.path.nearest(x, z).d2)); return d; };
  const nearSc = (x, z) => scDist(x, z) - 1.8; // avstånd utanför genvägarnas vägkant
  const inSite = (x, z) => x > SITE.x0 && x < SITE.x1 && z > SITE.z0 && z < SITE.z1;
  const inMound = (x, z) => x > MOUND.x0 && x < MOUND.x1 && Math.abs(z - MOUND.z) < MOUND.dz;
  // Flacka av- och påfarter: öppna vallarna där vägarna går ihop
  fitShortcutOpenings(B, world, RAPIER, track);

  makeGround(scene, world, RAPIER, { size: 180, ground: track.ground });


  // --- banans zoner --------------------------------------------------------
  const zoneOf = (p) => {
    if (p.x > MOUND.x0 && p.x < MOUND.x1 && Math.abs(p.z - MOUND.z) < 3.5) return 'tunnel';
    if (Math.abs(p.x - YARD) < 3.5 && p.z < ELM - 5.5 && p.z > ALLEY + 6) return 'yard';
    if (p.z < ALLEY + 6 && p.z > ALLEY - 3 && p.x < YARD + 3 && p.x > WEST + 6.5) return 'alley';
    return 'street';
  };
  const zones = track.pts.map(zoneOf);
  const kindAt = (i) => {
    const p = track.pts[i];
    if (raised(p)) return 'plywood';
    if (zones[i] === 'tunnel') return p.x > TUNNEL.x0 - 0.6 && p.x < TUNNEL.x1 + 0.6 ? 'dirtDark' : 'dirt';
    if (zones[i] === 'alley') return 'concrete';
    if (zones[i] === 'yard') return p.z > GARAGE.z0 - 0.2 ? 'concrete' : 'pavers';
    return 'asphalt';
  };
  addTrackSurfaces(B, track, kindAt);
  // Genvägarnas ytor: grus, plankramp och uppfart; garageuppfart och trädgårdsgång
  if (scs[0]) addTrackSurfaces(B, scs[0].path, (i) => {
    const p = scs[0].path.pts[i];
    return raised(p) ? 'plywood' : p.z > -21 || p.z < -33.5 ? 'concrete' : 'dirt';
  });
  let garage = null;
  if (scs[1]) {
    const P = scs[1].path;
    const gi = P.nearest(33, 20.3).index, t = P.tangents[gi];
    garage = { x: P.pts[gi].x, z: P.pts[gi].z, rot: Math.atan2(t.x, t.z), d: 6.4, w: 6.6, gi }; // brett: bilarna kommer in snett efter krönet
    const exit = P.dist[gi] + garage.d / 2 + 0.6;
    addTrackSurfaces(B, P, (i) => (P.dist[i] < exit || P.dist[i] > P.length - 5 ? 'concrete' : 'pavers'));
  }

  // Rondellens ö
  let rbMin = Infinity;
  for (const p of track.pts) rbMin = Math.min(rbMin, Math.hypot(p.x - RB.x, p.z - RB.z));
  const islandR = rbMin - curbOut - 0.35;
  addIsland(B, world, RAPIER, { x: RB.x, z: RB.z, r: islandR });
  const inRB = (x, z, pad = 0) => Math.hypot(x - RB.x, z - RB.z) < islandR + pad;

  // --- linjer och övergångsställen ------------------------------------------
  const idx = (x, z) => track.nearest(x, z).index;
  const crosswalks = [idx(-30, MAPLE), idx(OAK, -29), idx(32, ELM), idx(3, ELM), idx(WEST, -24)].filter((i) => !raised(track.pts[i]));
  const nearIdx = (i, list, span) => list.some((j) => { const d = Math.abs(i - j); return Math.min(d, track.N - d) < span; });
  const centre = (i) => {
    const p = track.pts[i];
    return kindAt(i) === 'asphalt' && !inRB(p.x, p.z, 7) && !nearIdx(i, [0], 4) && !nearIdx(i, crosswalks, 4);
  };
  if (B) addTrackPaint(B, track, {
    centre, crosswalks,
    manholes: [[idx(-12, MAPLE), 0.9], [idx(10, ELM), -0.8], [idx(OAK, -34), -0.8], [idx(18, ELM), 0.6], [idx(-6, ELM), -0.4], [idx(WEST, -30), -1.0], [idx(-22, ALLEY), 0.5], [idx(WEST, -20), 0.7]],
  });

  // --- gator utanför banan -----------------------------------------------
  const armBand = (x, z, pad, skip = null) => ARMS.some((A) => {
    if (A === skip) return false;
    const dx = A.b[0] - A.a[0], dz = A.b[1] - A.a[1], len = Math.hypot(dx, dz);
    const tx = dx / len, tz = dz / len;
    const s = (x - A.a[0]) * tx + (z - A.a[1]) * tz, l = (x - A.a[0]) * -tz + (z - A.a[1]) * tx;
    return s > -pad && s < len + pad && Math.abs(l) < 2 + pad;
  });
  const crossings = [];
  for (const A of ARMS) crossings.push(A.a);
  crossings.push([WEST, ELM]);
  const inCrossing = (x, z, pad) => crossings.some(([cx, cz]) => Math.abs(x - cx) < pad && Math.abs(z - cz) < pad);
  for (const A of ARMS) {
    addStreet(B, world, RAPIER, {
      a: A.a, b: A.b, half: 2,
      free: (x, z, what) => {
        const d = near(x, z);
        if (what === 'asphalt') return zoneOf({ x, z }) === 'street' || d > curbOut;
        // Nedfasad kantsten närmast banan: en bil som går brett ska inte fastna
        if (what === 'curb') return d > curbOut + 3.5 && !inCrossing(x, z, 2.3) && !armBand(x, z, 0.3, A) && !inRB(x, z, 1);
        return d > curbOut + VERGE + 0.2 && !armBand(x, z, 0.25 + VERGE + 0.1, A) && !inRB(x, z, 1);
      },
    });
    // Mittlinje och övergångsställe en bit in på gatan
    const len = Math.hypot(A.b[0] - A.a[0], A.b[1] - A.a[1]);
    addStreetPaint(B, { a: A.a, b: A.b, from: 12 / len, to: 1, crossAt: [7.5] });
    // Avspärrning där gatan möter banan
    if (A.fromTrack) {
      const tx = (A.b[0] - A.a[0]) / len, tz = (A.b[1] - A.a[1]) / len;
      let s = 1;
      while (s < 20 && (near(A.a[0] + tx * s, A.a[1] + tz * s) < curbOut + 0.9 || fromLine(A.a[0] + tx * s, A.a[1] + tz * s) < 3.4 || near(A.a[0] + tx * s - tz * 1.6, A.a[1] + tz * s + tx * 1.6) < curbOut + 0.6 || near(A.a[0] + tx * s + tz * 1.6, A.a[1] + tz * s - tx * 1.6) < curbOut + 0.6)) s += 0.25;
      s += 5; // en bit in på sidogatan: den som går brett i en sväng ska hinna vända
      for (const l of [-1, 1]) addBarricade(B, world, RAPIER, { x: A.a[0] + tx * s - tz * l, z: A.a[1] + tz * s + tx * l, rot: Math.atan2(tx, tz) + Math.PI / 2, w: 1.8 });
    }
  }

  // Trottoarer längs banans gator
  addTrackSidewalks(B, track, (i, side) => {
    if (zones[i] !== 'street') return false;
    const p = track.pts[i], n = track.normals[i];
    const off = curbOut + VERGE + WALK / 2;
    const x = p.x + n.x * off * side, z = p.z + n.z * off * side;
    const nn = track.nearest(x, z);
    const di = Math.abs(nn.index - i);
    if (Math.min(di, track.N - di) > 25 || Math.sqrt(nn.d2) < curbOut + VERGE) return false;
    if (zoneOf({ x, z }) !== 'street' || inSite(x, z) || inMound(x, z) || nearSc(x, z) < 0.6) return false;
    return !inRB(x, z, 1.2) && !armBand(x, z, 0.25 + VERGE + 0.2);
  });

  // Låg rundad kantsten längs gatorna: bara ritad, bilarna rullar upp på
  // gräsremsan utan att studsa
  for (const side of [1, -1]) addTrackCurb(B, null, RAPIER, {
    track, i0: 0, i1: track.N - 1, side, h: 0.035, t: 0.25,
    ok: (x, z) => zoneOf({ x, z }) === 'street' && !raised(track.pts[track.nearest(x, z).index]) && nearSc(x, z) > 0.3 && !inRB(x, z, 0.2),
  });

  // --- hus längs gatorna ------------------------------------------------------
  const rects = []; // upptagna ytor: {x, z, rot, hw, hd}
  const inRect = (x, z, R, pad = 0) => {
    const c = Math.cos(R.rot), s = Math.sin(R.rot), dx = x - R.x, dz = z - R.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < R.hw + pad && Math.abs(lz) < R.hd + pad;
  };
  const blocked = (x, z, pad = 0) => rects.some((R) => inRect(x, z, R, pad));
  const rectPoints = (R, step = 1.5) => {
    const out = [];
    const c = Math.cos(R.rot), s = Math.sin(R.rot);
    for (let u = -R.hw; u <= R.hw + 0.01; u += Math.max(0.5, (R.hw * 2) / Math.ceil((R.hw * 2) / step))) for (let v = -R.hd; v <= R.hd + 0.01; v += Math.max(0.5, (R.hd * 2) / Math.ceil((R.hd * 2) / step))) {
      out.push([R.x + u * c + v * s, R.z - u * s + v * c]);
    }
    return out;
  };
  const streetBand = 2 + 0.25 + VERGE + WALK + 0.8;
  // Husen står på plan mark: tomten (med framsidan ner mot gatan) får luta högst en halv meter
  const footY = (R) => Math.min(...rectPoints(R).map(([x, z]) => groundY(x, z)));
  const flatLot = (R) => {
    const hs = rectPoints({ ...R, hd: R.hd + 5 }).map(([x, z]) => groundY(x, z));
    return Math.max(...hs) - Math.min(...hs) < 0.5;
  };
  const rectFree = (R) => flatLot(R) && rectPoints(R).every(([x, z]) => near(x, z) > streetBand && !armBand(x, z, streetBand - 2) && !inRB(x, z, 9) && !blocked(x, z, 1.2) && Math.abs(x) < 120 && Math.abs(z) < 120);

  // Reserverat: genvägens tomt (garage, hus och bakgård med lekplats),
  // byggplatsen, grusgången, garagetomten och byggkullen över Elm
  rects.push({ x: -3, z: 5, rot: 0, hw: 9.5, hd: 16.5 });
  rects.push({ x: 3, z: -50.5, rot: 0, hw: 19.5, hd: 8 });
  rects.push({ x: -26.25, z: -27.25, rot: 0, hw: 12.25, hd: 10.75 });
  rects.push({ x: 30, z: 9.75, rot: 0, hw: 12, hd: 16.25 });
  rects.push({ x: 28, z: -51, rot: 0, hw: 10.5, hd: 9 });
  rects.push({ x: 28, z: -32, rot: 0, hw: 10.5, hd: 6 });

  const houses = [];
  let seed = 11;
  for (const F of FRONTAGE) {
    const dx = F.b[0] - F.a[0], dz = F.b[1] - F.a[1], len = Math.hypot(dx, dz);
    const tx = dx / len, tz = dz / len;
    for (const side of [1, -1]) {
      // Normalen mot husets sida; fronten pekar tillbaka mot gatan
      const nx = -tz * side, nz = tx * side;
      const rot = Math.atan2(-nx, -nz);
      for (let s = 4 + r() * 4; s < len - 6;) {
        const w = 9 + r() * 2.5, d = 7.6 + r() * 1.2;
        const garage = r() < 0.78 ? (r() < 0.5 ? 'left' : 'right') : null;
        const lotW = w + (garage ? 6.2 : 0) + 4 + r() * 3;
        const gOff = garage === 'left' ? -3.1 : garage === 'right' ? 3.1 : 0;
        const front = 10.6 + r() * 1.2;
        const off = front + d / 2;
        // Lokal x (husets höger) i världen: vektor (cos rot, -sin rot)
        const rx = Math.cos(rot), rz = -Math.sin(rot);
        const along = s + lotW / 2;
        let cx = F.a[0] + tx * along + nx * off, cz = F.a[1] + tz * along + nz * off;
        cx -= rx * gOff; cz -= rz * gOff;
        const R = { x: cx + rx * gOff, z: cz + rz * gOff, rot, hw: w / 2 + (garage ? 3.1 : 0) + 0.3, hd: d / 2 + 1.6 };
        R.x += -nx * 0.9; R.z += -nz * 0.9; // täck verandan framför huset
        if (rectFree(R)) {
          rects.push(R);
          const h = { x: cx, z: cz, y: footY(R), rot, w, d, garage, toStreet: off - curbOut, seed: seed++, front, street: F, side, nx, nz, rx, rz };
          h.hoop = garage && r() < 0.18;
          houses.push(h);
          s += lotW;
        } else s += 3;
      }
    }
  }

  // Genvägens hus och genomfartsgaraget
  const yardHouse = { x: 0.6, z: 12.6, y: footY({ x: 0.6, z: 12.6, rot: 0, hw: 5.1, hd: 4 }), rot: 0, w: 10.2, d: 8, garage: null, toStreet: ELM - curbOut - 12.6, seed: 5, siding: 0xf3e7c4, roof: 0x6b5143, accent: 0x24344f, chimney: true };
  addHouse(B, world, RAPIER, yardHouse);
  addOpenGarage(B, world, RAPIER, { x: YARD, z: (GARAGE.z0 + GARAGE.z1) / 2, rot: 0, w: 6.6, d: GARAGE.z1 - GARAGE.z0, siding: 0xf3e7c4, roof: 0x6b5143 });

  for (const h of houses) addHouse(B, world, RAPIER, h);
  // Husen vid genvägarna: villan bredvid grusgångens uppfart och villan vid garaget
  addHouse(B, world, RAPIER, { x: -20, z: -26, y: footY({ x: -20, z: -26, rot: 0, hw: 4.7, hd: 3.8 }), rot: Math.PI, w: 9.4, d: 7.6, garage: null, toStreet: 14 - curbOut, seed: 41, siding: 0xcfe0ea, roof: 0x4f5a66, accent: 0x6a2424 });
  addHouse(B, world, RAPIER, { x: 30.6, z: -1.2, y: footY({ x: 30.6, z: -1.2, rot: Math.PI / 2, hw: 4.5, hd: 3.8 }), rot: Math.PI / 2, w: 9, d: 7.6, garage: null, toStreet: OAK - 30.6 - curbOut, seed: 42, siding: 0xf0d3c6, roof: 0x55575c, accent: 0x24344f });
  if (garage) addOpenGarage(B, world, RAPIER, { x: garage.x, z: garage.z, rot: garage.rot + Math.PI, w: garage.w, d: garage.d, siding: 0xf0d3c6, roof: 0x55575c });

  // Fullstora bilar: en pickup på en uppfart vid Maple, en personbil på uppfarten intill
  const local = (h, lx, lz) => [h.x + h.rx * lx + (-h.nx) * lz, h.z + h.rz * lx + (-h.nz) * lz];
  const withGarage = houses.filter((h) => h.garage);
  const pickupHouse = withGarage.find((h) => h.street === FRONTAGE[0] && h.side === 1 && h.x > -10 && h.x < 30) || withGarage[0];
  const sedanHouse = withGarage.find((h) => h !== pickupHouse && h.street === FRONTAGE[4] && h.x > 0) || withGarage[1];
  const parked = [];
  for (const [h, kind, color] of [[pickupHouse, 'pickup', 0x2f5d8a], [sedanHouse, 'sedan', 0xb3262a]]) {
    if (!h) continue;
    const gx = (h.garage === 'left' ? -1 : 1) * (h.w / 2 + 3.1);
    const [px, pz] = local(h, gx, h.d / 2 - 0.6 + (kind === 'pickup' ? 3.4 : 3.0));
    const rot = h.rot + Math.PI / 2;
    addCar(B, world, RAPIER, { x: px, z: pz, rot, kind, color });
    parked.push([px, pz]);
  }
  // En personbil parkerad vid kanten på Elms västra del (rakt fram före svängen in på uppfarten)
  addCar(B, world, RAPIER, { x: -19, z: ELM - 1.0, rot: Math.PI, kind: 'sedan', color: 0xe0dccf });
  addCar(B, world, RAPIER, { x: 70, z: MAPLE + 1.0, rot: 0, kind: 'pickup', color: 0x8c1d22 });

  // --- trädgårdar: staket, häckar, träd, brevlådor och soptunnor -------------
  const treeOk = (x, z, rad) => near(x, z) > curbOut + rad && nearSc(x, z) > rad && !inSite(x, z) && !inMound(x, z) && !armBand(x, z, 0.4 + rad) && !inRB(x, z, 2) && !rects.some((R) => inRect(x, z, R, rad * 0.5)) && !parked.some(([px, pz]) => Math.hypot(px - x, pz - z) < 3.5);
  const trees = [];
  for (const h of houses) {
    const gs = h.garage === 'left' ? -1 : h.garage === 'right' ? 1 : 0;
    // Främre tomtgräns: staket eller häck, med öppning för uppfart och gång
    const zl = h.d / 2 + (h.front - curbOut - VERGE - WALK) - 0.45;
    const lotHalf = h.w / 2 + (gs ? 6.2 : 0) / 2 + 2;
    const xc = gs * 3.1;
    const gaps = [[-0.85, 0.85]];
    if (gs) gaps.push([gs * (h.w / 2 + 3.1) - 2.7, gs * (h.w / 2 + 3.1) + 2.7]);
    const k = r();
    const segs = [];
    let x0 = xc - lotHalf;
    for (const [g0, g1] of gaps.sort((a, b) => a[0] - b[0])) { if (g0 > x0 + 0.5) segs.push([x0, g0]); x0 = Math.max(x0, g1); }
    if (xc + lotHalf > x0 + 0.5) segs.push([x0, xc + lotHalf]);
    for (const [a, b] of segs) {
      const [ax, az] = local(h, a, zl), [bx, bz] = local(h, b, zl);
      if (near(ax, az) < curbOut + 1 || near(bx, bz) < curbOut + 1) continue;
      if (k < 0.34) addPicketFence(B, world, RAPIER, { points: [[ax, az], [bx, bz]] });
      else if (k < 0.55) addHedge(B, world, RAPIER, { x: (ax + bx) / 2, z: (az + bz) / 2, w: b - a, d: 0.6, h: 0.85, rot: h.rot });
    }
    // Träd i trädgården
    for (const [lx, lz] of [[-gs * (h.w / 2 + 1.5) + (gs ? 0 : -h.w / 2), h.d / 2 + 3.4], [(r() - 0.5) * h.w, -h.d / 2 - 5]]) {
      const [x, z] = local(h, lx, lz);
      if (treeOk(x, z, 2.2)) trees.push({ x, z, h: 7 + r() * 4, s: 2.4 + r() * 1.4, seed: seed++, tint: r() });
    }
    // Brevlåda vid uppfarten, ibland soptunnor (tömningsdag)
    const mbX = gs ? gs * (h.w / 2 + 3.1) - gs * 3.1 : 1.4;
    const [mx, mz] = local(h, mbX, h.toStreet - VERGE / 2);
    if (near(mx, mz) > curbOut + 0.25 && near(mx, mz) < curbOut + VERGE + 0.6 && fromLine(mx, mz) > 2.2 && Math.hypot(mx - DRIVE.to[0], mz - DRIVE.to[1]) > 15) addMailbox(B, world, RAPIER, { x: mx, z: mz, rot: h.rot, seed: h.seed, color: [0x2b2b2b, 0x24344f, 0x4a5a4a, 0x7a2a22][h.seed % 4] });
    if (gs && r() < 0.35) {
      for (const k2 of [0, 1]) {
        // Inne på gräsmattan, inte vid gräsremsan där bilarna tar ut svängarna
        const [bx, bz] = local(h, gs * (h.w / 2 + 3.1) + gs * (3.0 + k2 * 0.75), h.toStreet - 2.6);
        if (near(bx, bz) > curbOut + VERGE + 1) addBin(B, world, RAPIER, { x: bx, z: bz, rot: h.rot, color: k2 ? 0x2a5d9a : 0x2d6a3e });
      }
    }
  }

  // Gatuträd på gräsremsan, gatlyktor och brandposter längs banan
  const vergeOff = curbOut + VERGE / 2;
  const driveways = houses.filter((h) => h.garage).map((h) => {
    const gx = (h.garage === 'left' ? -1 : 1) * (h.w / 2 + 3.1);
    const [x, z] = local(h, gx, h.d / 2 + (h.toStreet - h.d / 2) / 2);
    return { x, z, rot: h.rot, hw: 3.2, hd: (h.toStreet - h.d / 2) / 2 + 0.5 };
  });
  const walkways = houses.map((h) => { const [x, z] = local(h, h.garage ? -(h.garage === 'left' ? -1 : 1) * h.w * 0.12 : 0, h.toStreet - 1); return { x, z, rot: h.rot, hw: 1.2, hd: 2 }; });
  const vergeFree = (x, z) => !inSite(x, z) && !inMound(x, z) && nearSc(x, z) > 1.2 && !driveways.some((R) => inRect(x, z, R)) && !walkways.some((R) => inRect(x, z, R)) && !armBand(x, z, 1.4) && !inRB(x, z, 2) && zoneOf({ x, z }) === 'street';
  const vergeSpot = (i, side) => {
    const p = track.pts[i], n = track.normals[i];
    const x = p.x + n.x * vergeOff * side, z = p.z + n.z * vergeOff * side;
    const nn = track.nearest(x, z);
    const di = Math.abs(nn.index - i);
    if (Math.min(di, track.N - di) > 20 || Math.sqrt(nn.d2) < curbOut + 0.2) return null;
    return vergeFree(x, z) ? [x, z] : null;
  };
  const step = Math.round(13 / track.spacing);
  let lampSide = 1;
  for (let i = 4; i < track.N; i += step) {
    if (zones[i] !== 'street' || raised(track.pts[i]) || nearIdx(i, crosswalks, 6)) continue;
    for (const side of [1, -1]) {
      const sp = vergeSpot(i, side);
      if (sp && r() < 0.75) trees.push({ x: sp[0], z: sp[1], h: 8 + r() * 3.5, s: 2.6 + r() * 1.2, seed: seed++, tint: r() * 0.5 });
    }
    const j = (i + Math.round(step / 2)) % track.N;
    const sp = zones[j] === 'street' && !raised(track.pts[j]) ? vergeSpot(j, lampSide) : null;
    if (sp) {
      const n = track.normals[j];
      addLamp(B, world, RAPIER, { x: sp[0], z: sp[1], rot: Math.atan2(-n.x * lampSide, -n.z * lampSide) });
      lampSide = -lampSide;
    }
  }
  for (const [x, z] of [[-24, MAPLE - 1], [20, MAPLE + 1], [30, MAPLE + 1], [OAK - 1, -32], [OAK + 1, -14], [26, ELM - 1], [WEST + 1, -6], [WEST - 1, -26], [-20, MAPLE + 1]]) {
    const i = idx(x, z), n = track.normals[i], p = track.pts[i];
    const side = Math.sign((x - p.x) * n.x + (z - p.z) * n.z) || 1;
    const hx = p.x + n.x * (curbOut + 0.45) * side, hz = p.z + n.z * (curbOut + 0.45) * side;
    if (vergeFree(hx, hz)) addHydrant(B, world, RAPIER, { x: hx, z: hz });
  }

  // --- genvägen: uppfart, garage, bakgård i slänten och staket ----------------
  // Staket mot grannen väster om bakgården och längs bakgatan
  const fenceW = YARD - curbOut - 0.45;
  addPicketFence(B, world, RAPIER, { points: [[fenceW, GARAGE.z0 - 0.3], [fenceW, ALLEY + curbOut + 1.6], [-14.5, ALLEY + curbOut + 1.6]] });
  addPicketFence(B, world, RAPIER, { points: [[-5.6, ALLEY + 2.7], [6.3, ALLEY + 2.7], [6.3, GARAGE.z0 - 1]] });
  addPicketFence(B, world, RAPIER, { points: [[-14.5, ALLEY - curbOut - 1.2], [YARD + 12, ALLEY - curbOut - 1.2]] });
  // Bakgården är en brant gräsbacke med fruktträd och tegel som blev över
  // från bygget
  for (const [x, z, k] of [[-3.6, 6.2, 1], [3.6, -10.2, 2], [-4.6, -11, 3], [5.6, 7.4, 4]]) addBrickStack(B, world, RAPIER, { x, z, layers: k % 3 + 1, seed: k });
  trees.push({ x: 1.5, z: -9.4, h: 9, s: 3.2, seed: 901, tint: 0.2 });
  trees.push({ x: 2.4, z: -2.5, h: 6.5, s: 2.6, seed: 902, tint: 0.4 });
  trees.push({ x: -3.2, z: 0.8, h: 6, s: 2.3, seed: 903, tint: 0.6 });
  addHedge(B, world, RAPIER, { x: YARD + curbOut + 0.55, z: GARAGE.z1 + 2.6, w: 4.2, d: 0.6, h: 0.75, rot: Math.PI / 2 });
  addHedge(B, world, RAPIER, { x: YARD - curbOut - 0.55, z: GARAGE.z1 + 2.6, w: 4.2, d: 0.6, h: 0.75, rot: Math.PI / 2 });
  // Soptunnor längs bakgatan
  for (const x of [-34, -32.9, -27, -25.9, -19.5, -18.4]) addBin(B, world, RAPIER, { x, z: ALLEY + 3.0, rot: Math.PI, color: [0x2d6a3e, 0x2a5d9a, 0x3a3a3a][Math.abs(Math.round(x)) % 3] });

  const solidMound = buildSite({ B, scene, world, RAPIER, track, near, scDist, nearSc, idx, curbOut });

  // --- träd, horisont och moln ----------------------------------------------
  for (const t of trees) addTree(B, world, RAPIER, t);
  if (B) {
    // Avlägsna hus längs gatorna och trädridåer i diset
    let fs = 300;
    for (const F of [...ARMS.map((A) => ({ a: A.a, b: A.b }))]) {
      const dx = F.b[0] - F.a[0], dz = F.b[1] - F.a[1], len = Math.hypot(dx, dz), tx = dx / len, tz = dz / len;
      for (const side of [1, -1]) {
        const nx = -tz * side, nz = tx * side;
        for (let s = 0; s < len; s += 15) {
          const x = F.a[0] + tx * s + nx * 15, z = F.a[1] + tz * s + nz * 15;
          if (Math.max(Math.abs(x), Math.abs(z)) < 100 || Math.max(Math.abs(x), Math.abs(z)) > 150) continue;
          addFarHouse(B, { x, z, rot: Math.atan2(-nx, -nz), seed: fs++ });
        }
      }
    }
    const far = [];
    for (let k = 0; k < 90; k++) {
      const a = r() * Math.PI * 2, d = 105 + r() * 70;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (armBand(x, z, 5)) continue;
      far.push({ x, z, s: 4 + r() * 4, seed: k });
    }
    addFarTrees(B, far);
    B.live.push(...growHoodLawn(scene, B, { size: 176, ground: groundY, tracks: [track, ...scs.map((sc) => sc.path)], islands: [{ x: RB.x, z: RB.z, r: islandR - 0.2, y: groundY(RB.x, RB.z) + 0.2 }] }));
    B.flush(scene);
  }
  // Molnen ritas av himmelskupolen (skyDome) i stället för platta skyltar

  // Lösa fotbollar vid trottoarkanten
  const loose = [];
  for (const [i, lat] of [[idx(28, MAPLE), 1.6], [idx(-22, ALLEY), -1.5]]) {
    const pz = track.poseAt(i, lat);
    loose.push(addLooseBall(scene, world, RAPIER, { x: pz.x, z: pz.z }));
  }
  solidMound();
  return loose.filter((p) => p && p.body);
}

// Byggplatsen vid starten, diket, jordtunneln och staketen längs bakgatan och
// genvägarna (staketen och tunnelväggarna är banans kanter där vallarna saknas).
function buildSite({ B, scene, world, RAPIER, track, near, scDist, nearSc, idx, curbOut }) {
  const scs = track.shortcuts || [];

  // --- start: bom, vaktkur, grävmaskin och jordhögar ------------------------
  addBoomGate(B, world, RAPIER, { x: START_X - 0.8, z: MAPLE - curbOut - 0.7, rot: -Math.PI / 2, len: 4.7, raise: 1.22 });
  addBooth(B, world, RAPIER, { x: START_X - 3.4, z: MAPLE - curbOut - 3.2, rot: 0 });
  addDirtPatch(B, { x: 3, z: -50.5, rx: 18, rz: 7, seed: 3 });
  addDirtPatch(B, { x: 3, z: MAPLE - curbOut - 0.75, rx: 18.5, rz: 0.9, seed: 4, y: 0.014 });
  addDigger(B, world, RAPIER, { x: 5, z: -49.5, rot: -1.27, swing: 0 });
  addDirtPile(B, world, RAPIER, { x: 13, z: -47.2, r: 1.9, h: 1.3, seed: 1 });
  addDirtPile(B, world, RAPIER, { x: 16.5, z: -51, r: 2.4, h: 1.7, seed: 2 });
  addDirtPile(B, world, RAPIER, { x: -5, z: -53, r: 2.8, h: 1.8, seed: 3 });
  addDirtPile(B, world, RAPIER, { x: 8.5, z: -55, r: 2.0, h: 1.2, seed: 4 });
  addDirtPile(B, world, RAPIER, { x: 13.4, z: MAPLE + curbOut + 1.9, r: 1.0, h: 0.6, seed: 5 });
  addCar(B, world, RAPIER, { x: -10.5, z: -51.5, rot: 0.35, kind: 'sedan', color: 0xc4202a });
  for (const [x, z, l] of [[-1.5, -47, 3], [-0.9, -47.4, 2], [18.5, -46, 4]]) addBrickStack(B, world, RAPIER, { x, z, layers: l, seed: x * 7 });
  // Avloppsrör som väntar på att grävas ner. Det ligger längs gatan och går att köra igenom:
  // in på byggplatsen strax efter bommen, genom röret och ut på gatan igen före plankrampen.
  addSewerPipe(scene, world, RAPIER, { x: PIPE.x, z: PIPE.z, rot: Math.PI / 2, len: PIPE.len });
  // Koner längs byggplatsen och vid diket
  for (let x = SITE.x0 + 1; x < SITE.x1; x += 2.6) {
    if ((x > START_X - 6 && x < 8.5) || x > 16) continue; // fritt vid infarten, röret och utfarten
    addCone(B, world, RAPIER, { x, z: MAPLE - curbOut - 1.35 });
  }
  for (const x of [8.6, 13.6]) addCone(B, world, RAPIER, { x, z: MAPLE + curbOut + 0.6 });
  addBarricade(B, world, RAPIER, { x: 11.1, z: MAPLE + curbOut + 0.75, rot: Math.PI / 2, w: 1.8 });
  // Diket bredvid plankrampen: mörk jord på båda sidor
  for (const s of [-1, 1]) addDirtPatch(B, { x: (TRENCH.x0 + TRENCH.x1) / 2, z: MAPLE + s * (curbOut + 0.9), rx: 1.1, rz: 0.7, seed: 8 + s, col: [0.5, 0.42, 0.34], y: 0.016 });

  // --- jordtunneln under byggkullen på Maple Street ---------------------------
  // Väggarna står en bit utanför vägkanten: ideallinjen går 0,45 m från
  // kanten, och med väggen precis i kanten skrapade bilarna i den och
  // snurrade in med nosen i tunnelmynningen.
  const solid = addTunnel(B, world, RAPIER, {
    track, i0: idx(TUNNEL.x0, MAPLE), i1: idx(TUNNEL.x1, MAPLE), height: 2.5, wallOff: 2.35, mound: 3.9, fall: [4.5, 3], side: 10.5,
    roadNear: (x, z) => Math.min(near(x, z), scDist(x, z)),
  });

  // --- plankstaket: bakgatan och genvägarna ---------------------------------
  const runs = (pts, ok) => {
    const out = [];
    let cur = [];
    for (const p of pts) { if (ok(p[0], p[1])) cur.push(p); else { if (cur.length > 1) out.push(cur); cur = []; } }
    if (cur.length > 1) out.push(cur);
    return out;
  };
  const fence = (pts, ok) => { for (const run of runs(pts, ok)) addPlankFence(B, world, RAPIER, { points: run, ground: track.ground }); };
  for (const side of [-1, 1]) {
    const line = [];
    for (let x = -14.5; x >= -36; x -= 0.5) line.push([x, ALLEY + side * 2.12]);
    fence(line, (x, z) => nearSc(x, z) > 0.5);
  }
  // Längs genvägarna: på båda sidor, en bit från huvudgatorna
  scs.forEach((sc, k) => {
    const P = sc.path;
    for (const side of [-1, 1]) {
      const line = [];
      for (let i = 0; i < P.N - 1; i += 2) {
        const p = P.pts[i], n = P.normals[i];
        line.push([p.x + n.x * side * (P.roadHalf + 0.5), p.z + n.z * side * (P.roadHalf + 0.5)]);
      }
      fence(line, (x, z) => near(x, z) > (k === 0 && z > -22 ? 3.2 : 5) && (k === 0 || garageFree(x, z)));
    }
  });
  function garageFree(x, z) {
    const P = scs[1]?.path;
    if (!P) return true;
    const gi = P.nearest(33, 20.3).index, q = P.nearest(x, z);
    return Math.abs(P.dist[q.index] - P.dist[gi]) > 4.2 && !(P.dist[q.index] < P.dist[gi]);
  }
  // Soptunnor och tegel längs grusgången (utanför staketet)
  for (const [x, z, c] of [[-37.4, -20.6, 0x2d6a3e], [-37.4, -21.4, 0x2a5d9a], [-27.4, -30.2, 0x3a3a3a], [-26.6, -30.2, 0x2d6a3e]]) {
    if (nearSc(x, z) > 0.9) addBin(B, world, RAPIER, { x, z, rot: Math.PI / 2, color: c });
  }
  return solid;
}
