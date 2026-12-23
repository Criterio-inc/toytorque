import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, groups } from '../core/physics.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, canvas, toTex, wrapDraw, valueNoise, paintNoise, boxWorldUV, shadowed, fixedBody, boxCollider as kitBoxCollider, artCache } from './artKit.js';
import { wallMaterial, mossMaterial } from './gardenStone.js';
import { growBeds, growSprigs, boxPoints } from './gardenGrowth.js';
import { leafCardMaterial } from './plants.js';

const cached = artCache();
const boxCollider = (world, RAPIER, body, hx, hy, hz, x, y, z, rotY = 0, friction = 0.7) => kitBoxCollider(world, RAPIER, body, hx, hy, hz, x, y, z, rotY, friction);

// ---------------------------------------------------------------------------
// Procedurell grafik för den botaniska trädgården: gräsmatta, grusgång,
// stenmurar med mossa, damm och kanal med krusningar, stenbro, växthus i glas
// och järn, krukor, palmer, häckar och buskar. Allt ritas i canvas.
//
// Samma mönster som warehouseArt.js: (scene, world, RAPIER, opts). Utan scene
// byggs bara fysiken, utan world bara grafiken. Texturer och material cachas
// på modulnivå. Upprepade saker blir InstancedMesh, resten slås ihop per material.
// ---------------------------------------------------------------------------


const UP = new THREE.Vector3(0, 1, 0);

function cylCollider(world, RAPIER, body, r, h, x, y0, z) {
  world.createCollider(
    RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y0 + h / 2, z)
      .setFriction(0.6).setRestitution(0.2).setCollisionGroups(groups(G.WORLD)),
    body
  );
}

// --- canvas-hjälp ----------------------------------------------------------

const jit = (r, c, a) => c.map((v) => Math.max(0, Math.min(255, Math.round(v + (r() - 0.5) * a))));
const rgba = ([r, g, b], a = 1) => `rgba(${r},${g},${b},${a})`;

// --- geometrihjälp ---------------------------------------------------------

// Slår ihop geometrier med gemensam uppsättning attribut (allt görs oindexerat)
function mergeAll(geos, attrs = ['position', 'normal', 'uv']) {
  const list = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!attrs.includes(k)) n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(list);
}

// Vänder trianglarnas varv (efter spegling)
function flipWinding(geo) {
  for (const a of Object.values(geo.attributes)) {
    const s = a.itemSize;
    for (let t = 0; t < a.count; t += 3) for (let k = 0; k < s; k++) {
      const i1 = (t + 1) * s + k, i2 = (t + 2) * s + k;
      const v = a.array[i1]; a.array[i1] = a.array[i2]; a.array[i2] = v;
    }
  }
  return geo;
}

// UV ur världskoordinater (planprojektion uppifrån)
function planarUV(geo, metres, ox = 0, oz = 0) {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + ox) / metres; uv[i * 2 + 1] = (p.getZ(i) + oz) / metres; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Låda (bjälke) mellan två punkter
const _bm = new THREE.Matrix4(), _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3();
function beam(a, b, w, h) {
  _bz.subVectors(b, a);
  const len = _bz.length();
  _bz.normalize();
  _bx.crossVectors(Math.abs(_bz.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : UP, _bz).normalize();
  _by.crossVectors(_bz, _bx);
  const g = new THREE.BoxGeometry(w, h, len);
  _bm.makeBasis(_bx, _by, _bz).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g.applyMatrix4(_bm);
}

// ===========================================================================
// Texturer
// ===========================================================================

function soilMaterial() {
  return cached('soilMat', () => {
    const S = 256;
    const [c, ctx] = canvas(S);
    paintNoise(ctx, S, S, [52, 38, 27], { cells: 4, oct: 5, amt: 0.6, grain: 24, seed: 141 });
    const r = rng(142);
    for (let i = 0; i < 700; i++) {
      const v = 60 + r() * 70;
      ctx.fillStyle = r() < 0.15 ? `rgba(${v + 60},${v + 40},${v + 10},0.7)` : `rgba(${v * 0.6},${v * 0.42},${v * 0.3},0.6)`;
      ctx.beginPath(); ctx.ellipse(r() * S, r() * S, 1 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); ctx.fill();
    }
    return new THREE.MeshStandardMaterial({ map: toTex(c), roughness: 1 });
  });
}

// Oregelbundna stenplattor med mossa i fogarna (2,4 m per textur)
function paveMaterial() {
  return cached('paveMat', () => {
    const S = 512;
    const [c, ctx] = canvas(S);
    paintNoise(ctx, S, S, [86, 104, 60], { cells: 4, oct: 4, amt: 0.3, grain: 10, seed: 151 });
    const r = rng(152);
    const split = (x, y, w, h, d) => {
      if (d > 3 || (w < 110 && h < 110) || (d > 1 && r() < 0.2)) {
        const g = 150 + r() * 45, warm = (r() - 0.3) * 18;
        ctx.fillStyle = rgba([g + warm, g + warm * 0.5, g - warm * 0.3 - 8].map(Math.round));
        ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,245,0.12)'; ctx.fillRect(x + 6, y + 4, w - 12, 3);
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = `rgba(90,85,75,${0.06 + r() * 0.08})`;
          ctx.beginPath(); ctx.arc(x + r() * w, y + r() * h, 4 + r() * 16, 0, 7); ctx.fill();
        }
        return;
      }
      if (w > h) { const k = w * (0.35 + r() * 0.3); split(x, y, k, h, d + 1); split(x + k, y, w - k, h, d + 1); }
      else { const k = h * (0.35 + r() * 0.3); split(x, y, w, k, d + 1); split(x, y + k, w, h - k, d + 1); }
    };
    split(0, 0, S, S, 0);
    const map = toTex(c);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  });
}

function hedgeMaterial() {
  return cached('hedgeMat', () => {
    const S = 256;
    const [c, ctx] = canvas(S);
    paintNoise(ctx, S, S, [16, 30, 12], { cells: 4, oct: 4, amt: 0.5, grain: 10, seed: 161 });
    const r = rng(162);
    for (let i = 0; i < 2600; i++) {
      const x = r() * S, y = r() * S, l = 3 + r() * 4;
      const v = r();
      const col = v < 0.4 ? [20, 40, 15] : v < 0.8 ? [36, 64, 24] : [66, 96, 38];
      wrapDraw(S, S, x, y, l, (px, py) => {
        ctx.fillStyle = rgba(jit(r, col, 20), 0.9);
        ctx.beginPath(); ctx.ellipse(px, py, l, l * 0.55, r() * 3.2, 0, 7); ctx.fill();
      });
    }
    return new THREE.MeshStandardMaterial({ map: toTex(c), roughness: 0.9 });
  });
}

function frondTexture() {
  return cached('frondTex', () => {
    const W = 1024, H = 256;
    const [c, ctx] = canvas(W, H);
    ctx.clearRect(0, 0, W, H);
    ctx.scale(2, 2); // ritas i 512 × 128
    const r = rng(181);
    ctx.lineCap = 'round';
    for (let x = 18; x < 500; x += 4.2) {
      const u = x / 500;
      const L = 60 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), 0.8) * (1 - u * 0.35);
      for (const s of [1, -1]) {
        const col = jit(r, [118 + u * 30, 150 + u * 12, 66], 40);
        ctx.strokeStyle = rgba(col);
        ctx.lineWidth = 2.5 - u;
        const ex = x + L * 0.55, ey = 64 + s * L * (0.95 + (r() - 0.5) * 0.1);
        ctx.beginPath(); ctx.moveTo(x, 64); ctx.quadraticCurveTo(x + L * 0.15, 64 + s * L * 0.6, ex, ey); ctx.stroke();
      }
    }
    // Mittnerv
    ctx.strokeStyle = 'rgb(120,130,60)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(505, 64); ctx.stroke();
    return toTex(c, { repeat: false });
  });
}

function barkMaterial() {
  return cached('barkMat', () => {
    const S = 128;
    const [c, ctx] = canvas(S);
    paintNoise(ctx, S, S, [86, 78, 66], { cells: 4, oct: 4, amt: 0.45, grain: 20, seed: 191 });
    const r = rng(192);
    // Ringar av bladfästen
    for (let row = 0; row < 4; row++) {
      const y = row * 32;
      for (let x = 0; x < S; x += 16) {
        const ox = (row % 2) * 8;
        ctx.fillStyle = `rgba(${98 + r() * 34},${88 + r() * 30},${72 + r() * 24},0.9)`;
        ctx.beginPath(); ctx.moveTo(x + ox - 9, y + 26); ctx.lineTo(x + ox, y + 4); ctx.lineTo(x + ox + 9, y + 26); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(50,38,26,0.6)'; ctx.fillRect(0, y + 26, S, 4);
    }
    return new THREE.MeshStandardMaterial({ map: toTex(c), roughness: 0.95 });
  });
}

function potMaterial() {
  return cached('potMat', () => {
    const S = 128;
    const [c, ctx] = canvas(S);
    paintNoise(ctx, S, S, [235, 235, 235], { cells: 4, oct: 4, amt: 0.25, grain: 18, seed: 201 });
    const r = rng(202);
    // Kalkutfällning nertill
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(r() * S, S - Math.pow(r(), 2) * 40, 2 + r() * 5, 0, 7); ctx.fill();
    }
    return new THREE.MeshStandardMaterial({ map: toTex(c), vertexColors: true, roughness: 0.85 });
  });
}

function woodMaterial() {
  return cached('woodMat', () => {
    const [c, ctx] = canvas(256, 64);
    paintNoise(ctx, 256, 64, [150, 104, 64], { cells: 8, oct: 3, amt: 0.25, grain: 10, seed: 211 });
    const r = rng(212);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(80,50,28,${0.15 + r() * 0.2})`;
      ctx.lineWidth = 1;
      const y = r() * 64;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(80, y + (r() - 0.5) * 6, 170, y + (r() - 0.5) * 6, 256, y); ctx.stroke();
    }
    return new THREE.MeshStandardMaterial({ map: toTex(c), roughness: 0.7 });
  });
}

// ===========================================================================
// Stenmurar, upphöjda bäddar, terrass och trappsteg
// ===========================================================================

/**
 * walls: [{ x, z, w, d, h, rotY, top: 'moss'|'soil'|'pave', y }] (w längs lokala x).
 * En mesh per material: stensidor, mosskrön, jord och plattor. En kolliderare per låda.
 */
export function addStoneWalls(scene, world, RAPIER, walls) {
  if (world) {
    const body = fixedBody(world, RAPIER);
    for (const W of walls) boxCollider(world, RAPIER, body, W.w / 2, W.h / 2, W.d / 2, W.x, (W.y ?? 0) + W.h / 2, W.z, W.rotY ?? 0, 0.6);
  }
  if (!scene) return;
  const sides = [], moss = [], soil = [], pave = [];
  const m4 = new THREE.Matrix4();
  for (const W of walls) {
    const y0 = W.y ?? 0;
    m4.makeRotationY(W.rotY ?? 0).setPosition(W.x, y0, W.z);
    // Sidor i meter: texturen är 2 m bred och 1 m hög. Varje mur börjar på sitt ställe i den.
    const hw = W.w / 2, hd = W.d / 2;
    const cs = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    const pos = [], uv = [];
    let u = (W.x * 0.37 + W.z * 0.61) % 1;
    for (let k = 0; k < 4; k++) {
      const [ax, az] = cs[k], [bx, bz] = cs[(k + 1) % 4];
      const len = Math.hypot(bx - ax, bz - az);
      // Moturs sett ovanifrån ger utåtvända sidor med ordningen a0, a1, b1 / a0, b1, b0
      pos.push(ax, 0, az, ax, W.h, az, bx, W.h, bz, ax, 0, az, bx, W.h, bz, bx, 0, bz);
      uv.push(u, 0, u, W.h, u + len / 2, W.h, u, 0, u + len / 2, W.h, u + len / 2, 0); // blocken är lika stora i höga och låga murar
      u += len / 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    sides.push(g.applyMatrix4(m4));

    const top = W.top ?? 'moss';
    if (top === 'moss') {
      const cap = boxWorldUV(new THREE.BoxGeometry(W.w + 0.05, 0.05, W.d + 0.05), W.w + 0.05, 0.05, W.d + 0.05, 0.8);
      cap.translate(0, W.h + 0.015, 0);
      moss.push(cap.applyMatrix4(m4));
    } else {
      const plane = new THREE.PlaneGeometry(W.w, W.d);
      plane.rotateX(-Math.PI / 2);
      plane.translate(0, W.h + 0.002, 0);
      plane.applyMatrix4(m4);
      (top === 'soil' ? soil : pave).push(planarUV(plane, top === 'soil' ? 1.2 : 2.4));
      if (top === 'soil') {
        // Mosskant runt jorden
        const t = 0.16;
        for (const [bw, bd, bx, bz] of [[W.w + 0.04, t, 0, -hd + t / 2], [W.w + 0.04, t, 0, hd - t / 2], [t, W.d, -hw + t / 2, 0], [t, W.d, hw - t / 2, 0]]) {
          const cap = boxWorldUV(new THREE.BoxGeometry(bw, 0.06, bd), bw, 0.06, bd, 0.8);
          cap.translate(bx, W.h + 0.02, bz);
          moss.push(cap.applyMatrix4(m4));
        }
      }
    }
  }
  const add = (list, mat, cast = true) => {
    if (!list.length) return;
    scene.add(shadowed(new THREE.Mesh(mergeAll(list), mat), cast));
  };
  add(sides, wallMaterial());
  add(moss, mossMaterial());
  add(soil, soilMaterial(), false);
  add(pave, paveMaterial(), false);
}

// Trappa: steg som lådor (för addStoneWalls) upp mot en terrass med höjd h
export function stairs({ x, z, h, rotY = 0, width = 2.4, steps = 3, depth = 0.38 }) {
  const out = [];
  const dir = { x: Math.cos(rotY), z: -Math.sin(rotY) }; // lokala +x: ut från terrassen
  for (let k = 0; k < steps; k++) {
    const sh = h * (steps - k) / (steps + 1);
    const off = depth * (k + 0.5);
    out.push({ x: x + dir.x * off, z: z + dir.z * off, w: depth, d: width, h: sh, rotY, top: 'pave' });
  }
  return out;
}

// ===========================================================================
// Damm, kanal och fontän
// ===========================================================================

const WATER_Y = 0.17;

/** Stenkanter runt dammen och kanalen, som murar för addStoneWalls. */
export function waterRims({ pond, channel, rimW = 0.35, rimH = 0.3 }) {
  const out = [];
  const R = pond.r + rimW / 2;
  const n = 40;
  for (let k = 0; k < n; k++) {
    const th = ((k + 0.5) / n) * Math.PI * 2;
    if (channel && Math.cos(th) > 0 && Math.abs(Math.sin(th)) * R < channel.half + rimW * 0.5) continue;
    out.push({
      x: pond.x + Math.cos(th) * R, z: pond.z + Math.sin(th) * R,
      w: (2 * Math.PI * R) / n + 0.03, d: rimW, h: rimH, rotY: -(th + Math.PI / 2),
    });
  }
  if (!channel) return out; // en damm utan kanal
  const x0 = pond.x + Math.sqrt(Math.max(0, R * R - (channel.half + rimW / 2) ** 2)) - 0.1;
  const len = channel.x1 - x0;
  for (const s of [1, -1]) out.push({ x: x0 + len / 2, z: channel.z + s * (channel.half + rimW / 2), w: len, d: rimW, h: rimH });
  out.push({ x: channel.x1 + rimW / 2, z: channel.z, w: rimW, d: channel.half * 2 + rimW * 2, h: rimH + 0.1 });
  return out;
}

function waterMaterial() {
  return cached('waterMat', () => {
    const S = 256;
    // Färg: grönt vatten med mörkare och ljusare stråk
    const [c, ctx] = canvas(S);
    paintNoise(ctx, S, S, [58, 98, 76], { cells: 3, oct: 5, amt: 0.45, grain: 4, seed: 231 });
    const r = rng(232);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 70; i++) {
      ctx.strokeStyle = `rgba(170,210,170,${0.05 + r() * 0.08})`;
      const x = r() * S, y = r() * S, rad = 6 + r() * 20;
      wrapDraw(S, S, x, y, rad, (px, py) => { ctx.beginPath(); ctx.arc(px, py, rad, r() * 6, r() * 6 + 2); ctx.stroke(); });
    }
    const map = toTex(c);
    // Normalkarta ur sömlöst höjdbrus
    const h = valueNoise(S, S, 6, 3, rng(233));
    const [nc, nctx] = canvas(S);
    const img = nctx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const at = (xx, yy) => h[((yy + S) % S) * S + ((xx + S) % S)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * 6, dy = (at(x, y + 1) - at(x, y - 1)) * 6;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * S + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
      img.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
    const normalMap = toTex(nc, { srgb: false });
    return new THREE.MeshStandardMaterial({
      map, normalMap, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.12, metalness: 0.1, envMapIntensity: 1.0,
    });
  });
}

/** Vattenytor, näckrosor och fontän (bara grafik; kanterna kommer från waterRims). */
export function makeWater(scene, { pond, channel }) {
  if (!scene) return;
  const mat = waterMaterial();
  const surf = [];
  const disc = new THREE.CircleGeometry(pond.r + 0.05, 48);
  disc.rotateX(-Math.PI / 2);
  disc.translate(pond.x, WATER_Y, pond.z);
  surf.push(disc);
  if (channel) {
    const x0 = pond.x + pond.r * 0.6;
    const strip = new THREE.PlaneGeometry(channel.x1 - x0 + 0.05, channel.half * 2 + 0.06);
    strip.rotateX(-Math.PI / 2);
    strip.translate((x0 + channel.x1) / 2, WATER_Y - 0.002, channel.z);
    surf.push(strip);
  }
  // Vatten i fontänens skålar
  const lift = WATER_Y - 0.1;
  for (const [rr, y] of [[1.12, lift + 1.25], [0.52, lift + 1.94]]) {
    const d = new THREE.CircleGeometry(rr, 28);
    d.rotateX(-Math.PI / 2);
    d.translate(pond.x, y, pond.z);
    surf.push(d);
  }
  surf.forEach((g) => planarUV(g, 3.5));
  const water = new THREE.Mesh(mergeAll(surf), mat);
  water.receiveShadow = true;
  water.onBeforeRender = () => {
    const t = performance.now() / 1000;
    mat.map.offset.set(t * 0.012, t * 0.005);
    mat.normalMap.offset.set(-t * 0.03, t * 0.021);
  };
  scene.add(water);

  // Fontän: svarvad sten i två skålar
  const prof = [[0, 0], [0.62, 0], [0.62, 0.22], [0.42, 0.3], [0.24, 0.48], [0.2, 0.9], [0.3, 1.0], [1.18, 1.04], [1.32, 1.22], [1.26, 1.29], [1.12, 1.24],
    [0.2, 1.2], [0.15, 1.28], [0.12, 1.66], [0.2, 1.76], [0.58, 1.82], [0.64, 1.95], [0.58, 1.98], [0.5, 1.9], [0.12, 1.92], [0.09, 2.1], [0.16, 2.2], [0.1, 2.32], [0, 2.38]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const lathe = new THREE.LatheGeometry(prof, 28);
  const uvA = lathe.attributes.uv;
  for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 3, uvA.getY(i) * 1.6);
  lathe.translate(pond.x, lift, pond.z);
  scene.add(shadowed(new THREE.Mesh(lathe, wallMaterial())));

  // Rinnande vattenridåer från skålarna (rullande textur)
  const fall = cached('fallTex', () => {
    const [c, ctx] = canvas(64, 128);
    const r = rng(241);
    ctx.clearRect(0, 0, 64, 128);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(235,248,255,${0.15 + r() * 0.4})`;
      ctx.fillRect(r() * 64, r() * 128, 1 + r() * 2, 10 + r() * 40);
    }
    return toTex(c);
  });
  const fallMat = new THREE.MeshStandardMaterial({ map: fall, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.2, emissive: 0x334044 });
  const curtains = mergeAll([
    new THREE.CylinderGeometry(0.62, 0.66, 0.68, 28, 1, true).translate(0, 1.6, 0),
    new THREE.CylinderGeometry(1.3, 1.36, 1.12, 36, 1, true).translate(0, 0.66, 0),
  ]);
  curtains.translate(pond.x, lift, pond.z);
  const cm = new THREE.Mesh(curtains, fallMat);
  cm.onBeforeRender = () => { fall.offset.y = (performance.now() / 1000) * 0.9; };
  scene.add(cm);

  // Näckrosblad och några blommor
  const r = rng(251);
  const pads = [];
  for (let i = 0; i < 60 && pads.length < (channel ? 34 : 18); i++) {
    let x, z;
    if (!channel || r() < 0.5) {
      const a = r() * Math.PI * 2, d = 1.8 + r() * (pond.r - 2.3);
      x = pond.x + Math.cos(a) * d; z = pond.z + Math.sin(a) * d;
    } else {
      x = pond.x + pond.r + r() * (channel.x1 - pond.x - pond.r - 1); z = channel.z + (r() - 0.5) * (channel.half * 2 - 0.7);
      if (Math.abs(x - channel.bridgeX) < 3) continue;
    }
    pads.push({ x, z, s: 0.7 + r() * 0.6, a: r() * 6.3 });
  }
  const padGeo = new THREE.CircleGeometry(0.22, 14, 0.3, Math.PI * 2 - 0.45);
  padGeo.rotateX(-Math.PI / 2);
  const padMesh = new THREE.InstancedMesh(padGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide }), pads.length);
  const flowers = pads.filter((_, i) => i % 4 === 0);
  const flMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.07, 7).translate(0, 0.03, 0), new THREE.MeshStandardMaterial({ color: 0xf6a6c8, roughness: 0.6, emissive: 0x301018 }), flowers.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  pads.forEach((p, i) => {
    m.compose(new THREE.Vector3(p.x, WATER_Y + 0.006, p.z), q.setFromAxisAngle(UP, p.a), new THREE.Vector3(p.s, 1, p.s));
    padMesh.setMatrixAt(i, m);
    padMesh.setColorAt(i, col.setHSL(0.27 + r() * 0.06, 0.45, 0.28 + r() * 0.1));
  });
  flowers.forEach((p, i) => {
    m.compose(new THREE.Vector3(p.x + 0.05, WATER_Y + 0.01, p.z), q.identity(), new THREE.Vector3(1, 1, 1));
    flMesh.setMatrixAt(i, m);
  });
  padMesh.receiveShadow = true;
  scene.add(padMesh, flMesh);
}

/** Stenplattor i en ring runt dammen (bara grafik, plant på marken). */
export function makePaving(scene, { x, z, r0, r1 }) {
  if (!scene) return;
  const g = new THREE.RingGeometry(r0, r1, 48, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(x, 0.008, z);
  planarUV(g, 2.4);
  const mesh = new THREE.Mesh(g, paveMaterial());
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// ===========================================================================
// Växthuset: stensockel (via addStoneWalls), glasväggar och ett välvt glastak
// på vita järnbågar
// ===========================================================================

export function greenhouseBase(size, h = 0.8) {
  const G_ = size / 2 - 0.2;
  return [
    { x: 0, z: -G_, w: size, d: 0.4, h }, { x: 0, z: G_, w: size, d: 0.4, h },
    { x: -G_, z: 0, w: 0.4, d: size - 0.8, h }, { x: G_, z: 0, w: 0.4, d: size - 0.8, h },
  ];
}

export function makeGreenhouse(scene, world, RAPIER, { size, base = 0.8, eave = 6, crown = 15 }) {
  const G_ = size / 2 - 0.2;
  if (world) {
    const body = fixedBody(world, RAPIER);
    for (const [hx, hz, x, z] of [[G_ + 0.4, 0.2, 0, -G_], [G_ + 0.4, 0.2, 0, G_], [0.2, G_ + 0.4, -G_, 0], [0.2, G_ + 0.4, G_, 0]]) {
      boxCollider(world, RAPIER, body, hx, eave / 2, hz, x, eave / 2, z, 0, 0.5);
    }
  }
  if (!scene) return;
  const vault = (th) => ({ z: G_ * Math.cos(th), y: eave + (crown - eave) * Math.sin(th) });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const frame = [];
  const ARC = 32;
  // Bågar (spröjs) tvärs över, kraftigare var tredje
  const bays = 15, bay = (G_ * 2) / bays;
  for (let k = 0; k <= bays * 3; k++) {
    const x = -G_ + (k / 3) * bay;
    const main = k % 3 === 0;
    for (let i = 0; i < ARC; i++) {
      const a = vault((i / ARC) * Math.PI), b = vault(((i + 1) / ARC) * Math.PI);
      frame.push(beam(V(x, a.y, a.z), V(x, b.y, b.z), main ? 0.1 : 0.035, main ? 0.18 : 0.05));
    }
    // Stolpar i långväggarna
    for (const s of [1, -1]) frame.push(beam(V(x, base, s * G_), V(x, eave, s * G_), main ? 0.1 : 0.04, main ? 0.12 : 0.05));
  }
  // Längsgående åsar i taket
  for (let i = 1; i < 12; i++) {
    const a = vault((i / 12) * Math.PI);
    frame.push(beam(V(-G_, a.y, a.z), V(G_, a.y, a.z), 0.05, 0.07));
  }
  // Takfot och reglar i långväggarna
  for (const s of [1, -1]) for (const [y, w] of [[base + 0.04, 0.12], [(base + eave) / 2, 0.05], [eave, 0.18]]) {
    frame.push(beam(V(-G_, y, s * G_), V(G_, y, s * G_), w, w));
  }
  // Gavlar
  for (const sx of [1, -1]) {
    const x = sx * G_;
    for (let z = -G_; z <= G_ + 0.01; z += bay / 2) {
      const top = eave + (crown - eave) * Math.sqrt(Math.max(0, 1 - (z / G_) ** 2));
      frame.push(beam(V(x, base, z), V(x, top, z), 0.05, 0.06));
    }
    for (const y of [base + 0.04, (base + eave) / 2, eave, 9, 12, 14]) {
      const zz = y <= eave ? G_ : G_ * Math.sqrt(Math.max(0, 1 - ((y - eave) / (crown - eave)) ** 2));
      if (zz > 0.5) frame.push(beam(V(x, y, -zz), V(x, y, zz), 0.06, 0.06));
    }
  }
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ec, roughness: 0.45, metalness: 0.1 });
  const fm = new THREE.Mesh(mergeAll(frame), frameMat);
  fm.castShadow = true;
  scene.add(fm);

  // Glas: ett nät över valvet, långväggar och gavlar
  const glass = [];
  const roof = new THREE.BufferGeometry();
  const rp = [];
  for (let i = 0; i < ARC; i++) {
    const a = vault((i / ARC) * Math.PI), b = vault(((i + 1) / ARC) * Math.PI);
    rp.push(-G_, a.y, a.z, G_, a.y, a.z, G_, b.y, b.z, -G_, a.y, a.z, G_, b.y, b.z, -G_, b.y, b.z);
  }
  roof.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  roof.computeVertexNormals();
  glass.push(roof);
  for (const s of [1, -1]) {
    const w = new THREE.PlaneGeometry(G_ * 2, eave - base);
    w.translate(0, (base + eave) / 2, s * G_);
    glass.push(w);
  }
  const gable = new THREE.Shape();
  gable.moveTo(-G_, base);
  gable.lineTo(G_, base);
  for (let i = 0; i <= ARC; i++) { const a = vault((i / ARC) * Math.PI); gable.lineTo(a.z, a.y); }
  gable.closePath();
  for (const s of [1, -1]) {
    const g = new THREE.ShapeGeometry(gable);
    g.rotateY(Math.PI / 2);
    g.translate(s * G_, 0, 0);
    glass.push(g);
  }
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdff4ff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.2,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6,
  });
  const gm = new THREE.Mesh(mergeAll(glass, ['position', 'normal']), glassMat);
  gm.renderOrder = 2;
  scene.add(gm);
}

// ===========================================================================
// Växter: krukor, buskar, ormbunkar, blommor, palmer, cypresser, klotbuxbom
// ===========================================================================

function potGeometry() {
  return cached('potGeo', () => {
    const prof = [[0, 0], [0.17, 0], [0.18, 0.02], [0.235, 0.3], [0.27, 0.31], [0.275, 0.37], [0.255, 0.385], [0.235, 0.35], [0.232, 0.33], [0, 0.33]];
    const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 18);
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < g.attributes.position.count; i++) {
      const j = i % prof.length;
      const c = j >= 8 ? [0.2, 0.13, 0.08] : j >= 4 ? [0.5, 0.2, 0.105] : [0.44, 0.17, 0.09];
      col.set(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
}
export const POT_H = 0.33;

function instanced(scene, geo, mat, items, place, { cast = true, depth = null } = {}) {
  if (!items.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  items.forEach((it, i) => {
    const tint = place(it, p, q, s, c);
    mesh.setMatrixAt(i, m.compose(p, q, s));
    if (tint) mesh.setColorAt(i, c);
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  if (depth) mesh.customDepthMaterial = depth;
  scene.add(mesh);
  return mesh;
}

/**
 * Växter. Alla listor är [{x, z, y?, s?}]. pots kan ha plant: 'bush'|'fern'|'flower'|'ball'|'cone'.
 * palms: {x, z, y?, h, seed}. cypress: {x, z, y?, h}. Krukor, palmer och cypresser får kolliderare.
 */
export function addPlants(scene, world, RAPIER, { pots = [], bushes = [], ferns = [], flowers = [], palms = [], cypress = [], topiary = [] }) {
  bushes = [...bushes]; ferns = [...ferns]; flowers = [...flowers]; topiary = [...topiary];
  for (const p of pots) {
    const s = p.s ?? 1, y = (p.y ?? 0) + POT_H * s;
    const plant = { x: p.x, z: p.z, y, s: s * (p.plantScale ?? 1.25) };
    if (p.plant === 'bush') bushes.push(plant);
    else if (p.plant === 'fern') ferns.push(plant);
    else if (p.plant === 'flower') flowers.push({ ...plant, s: s * 1.0 });
    else if (p.plant === 'ball' || p.plant === 'cone') topiary.push({ ...plant, kind: p.plant, s: s * 0.95 });
  }
  if (world) {
    const body = fixedBody(world, RAPIER);
    for (const p of pots) { const s = p.s ?? 1; cylCollider(world, RAPIER, body, 0.26 * s, 0.38 * s, p.x, p.y ?? 0, p.z); }
    for (const p of palms) cylCollider(world, RAPIER, body, 0.24, p.h, p.x, p.y ?? 0, p.z);
    for (const p of cypress) cylCollider(world, RAPIER, body, 0.18 * p.h / 4 + 0.15, p.h * 0.6, p.x, p.y ?? 0, p.z);
  }
  if (!scene) return [];
  const r = rng(301);

  instanced(scene, potGeometry(), potMaterial(), pots, (it, p, q, s, c) => {
    const k = it.s ?? 1;
    p.set(it.x, it.y ?? 0, it.z); q.setFromAxisAngle(UP, r() * 6.3); s.set(k, k, k);
    c.setRGB(0.92 + r() * 0.16, 0.9 + r() * 0.12, 0.88 + r() * 0.12);
    return true;
  });

  const live = growBeds(scene, { bushes, ferns, flowers });
  const tips = [];

  // Klotbuxbom och kägelbuxbom
  const hedge = hedgeMaterial();
  const ball = cached('ballGeo', () => {
    const g = new THREE.IcosahedronGeometry(0.42, 3).translate(0, 0.42, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.5);
    return g;
  });
  const cone = cached('coneGeo', () => {
    const g = new THREE.ConeGeometry(0.36, 1.1, 14, 3).translate(0, 0.55, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 1.5);
    return g;
  });
  for (const [kind, geo] of [['ball', ball], ['cone', cone]]) {
    instanced(scene, geo, hedge, topiary.filter((t) => (t.kind ?? 'ball') === kind), (it, p, q, s, c) => {
      const k = it.s ?? 1;
      p.set(it.x, it.y ?? 0, it.z); q.setFromAxisAngle(UP, r() * 6.3); s.set(k, k, k);
      for (let n = 0; n < 420 * k * k; n++) {
        const a = r() * 6.283, y = r();
        if (kind === 'ball') { const e = Math.acos(1 - y * 1.75), d = new THREE.Vector3(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)); tips.push({ p: d.clone().multiplyScalar(0.41 * k).add(new THREE.Vector3(it.x, (it.y ?? 0) + 0.42 * k, it.z)), n: d, s: 1.15 }); }
        else { const h = 1 - Math.sqrt(y), d = new THREE.Vector3(Math.cos(a), 0.33, Math.sin(a)).normalize(); tips.push({ p: new THREE.Vector3(it.x + Math.cos(a) * 0.35 * k * (1 - h), (it.y ?? 0) + h * 1.08 * k, it.z + Math.sin(a) * 0.35 * k * (1 - h)), n: d, s: 1.15 }); }
      }
      c.setHSL(0.24, 0.2, 0.62 + r() * 0.1);
      return true;
    });
  }

  // Cypresser: svarvad flamform
  const cyp = cached('cypGeo', () => {
    const prof = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new THREE.Vector2(0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.8) * (1 - t * 0.35) + 0.01, t * 4)); }
    const g = new THREE.LatheGeometry(prof, 12);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 5);
    return g;
  });
  instanced(scene, cyp, hedge, cypress, (it, p, q, s, c) => {
    const k = it.h / 4;
    p.set(it.x, it.y ?? 0, it.z); q.setFromAxisAngle(UP, r() * 6.3); s.set(k * (0.9 + r() * 0.2), k, k * (0.9 + r() * 0.2));
    for (let n = 0; n < 420 * k; n++) { // yviga skott uppåt längs hela cypressen
      const a = r() * 6.283, t = Math.pow(r(), 1.25), rad = (0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.8) * (1 - t * 0.35)) * k * 0.97;
      tips.push({ p: new THREE.Vector3(it.x + Math.cos(a) * rad, (it.y ?? 0) + t * 4 * k, it.z + Math.sin(a) * rad), n: new THREE.Vector3(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6).normalize(), s: 3.4 });
    }
    c.setHSL(0.27, 0.25, 0.42 + r() * 0.08);
    return true;
  });
  live.push(...growSprigs(scene, tips, { cell: 7, far: 34, seed: 33 }));

  if (palms.length) addPalms(scene, palms);
  return live;
}

function addPalms(scene, palms) {
  const trunks = [], fronds = [];
  for (const P of palms) {
    const r = rng(P.seed ?? 1);
    const y0 = P.y ?? 0, H = P.h;
    const lean = new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize().multiplyScalar(0.3 + r() * 0.9);
    const at = (t) => new THREE.Vector3(P.x + lean.x * t * t, y0 + H * t, P.z + lean.z * t * t);
    // Stam: ringar längs kurvan, smalnar av uppåt med en krage under kronan
    const SEG = 12, RAD = 9;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, c = at(t);
      const rad = 0.2 * (1 - t * 0.35) + (t < 0.08 ? (0.08 - t) * 1.2 : 0) + (t > 0.93 ? 0.06 : 0);
      for (let j = 0; j <= RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        pos.push(c.x + Math.cos(a) * rad, c.y, c.z + Math.sin(a) * rad);
        uv.push(j / RAD * 2, t * H / 0.3);
      }
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j, b = a + RAD + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    tg.setIndex(idx);
    tg.computeVertexNormals();
    trunks.push(tg);

    // Blad: böjda remsor med lätt V-veck
    const top = at(1);
    const nF = 11 + Math.floor(r() * 4);
    for (let f = 0; f < nF; f++) {
      const a = (f / nF) * Math.PI * 2 + r() * 0.3;
      const e0 = 0.15 + r() * 0.85, L = 2.2 + r() * 1.1, droop = 0.7 + r() * 0.5, W = 0.75;
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      const fp = [], fuv = [], fidx = [];
      const S = 8;
      for (let i = 0; i <= S; i++) {
        const s = i / S;
        const c = top.clone().addScaledVector(dir, L * s * Math.cos(e0)).add(new THREE.Vector3(0, L * s * Math.sin(e0) - droop * L * s * s * 0.8, 0));
        const w = W * 0.5 * (1 - s * 0.3);
        for (const k of [-1, 0, 1]) {
          const v = c.clone().addScaledVector(side, k * w);
          v.y -= Math.abs(k) * w * 0.25;
          fp.push(v.x, v.y, v.z);
          fuv.push(s, (k + 1) / 2);
        }
      }
      for (let i = 0; i < S; i++) for (let k = 0; k < 2; k++) {
        const a0 = i * 3 + k, b0 = a0 + 3;
        fidx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
      g.setIndex(fidx);
      const front = g.toNonIndexed();
      front.computeVertexNormals();
      const nrm = front.attributes.normal;
      for (let i = 0; i < nrm.count; i++) {
        const v = new THREE.Vector3(nrm.getX(i), Math.abs(nrm.getY(i)), nrm.getZ(i)).add(new THREE.Vector3(0, 1.2, 0)).normalize();
        nrm.setXYZ(i, v.x, v.y, v.z);
      }
      fronds.push(front); // materialet är dubbelsidigt
    }
  }
  scene.add(shadowed(new THREE.Mesh(mergeAll(trunks), barkMaterial())));
  const { mat, depth } = cached('frondMat', () => {
    const map = frondTexture();
    return { mat: leafCardMaterial(map, { through: 0.3 }), depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.4 }) };
  });
  const fg = mergeGeometries(fronds);
  const col = new Float32Array(fg.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) col.set([0.6, 0.78, 0.5], i);
  fg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const fm = shadowed(new THREE.Mesh(fg, mat));
  fm.customDepthMaterial = depth;
  scene.add(fm);
}

// ===========================================================================
// Häckar och bänkar
// ===========================================================================

/** hedges: [{x, z, w, d, h, rotY}] klippta lådhäckar med kolliderare. */
export function addHedges(scene, world, RAPIER, hedges) {
  if (world) {
    const body = fixedBody(world, RAPIER);
    for (const H of hedges) boxCollider(world, RAPIER, body, H.w / 2, H.h / 2, H.d / 2, H.x, (H.y ?? 0) + H.h / 2, H.z, H.rotY ?? 0, 0.5);
  }
  if (!scene || !hedges.length) return [];
  const r = rng(302);
  const geos = hedges.map((H) => {
    const g = boxWorldUV(new THREE.BoxGeometry(H.w, H.h, H.d - 0.03, 1, 1, 1), H.w, H.h, H.d, 0.7);
    g.rotateY(H.rotY ?? 0);
    g.translate(H.x, (H.y ?? 0) + H.h / 2, H.z);
    return g;
  });
  scene.add(shadowed(new THREE.Mesh(mergeAll(geos), hedgeMaterial())));
  return growSprigs(scene, hedges.flatMap((H) => boxPoints(H, 260, r)), { cell: 5, far: 26, seed: 34 });
}

/** Parkbänkar av trä med gjutjärnsben: [{x, z, y?, rotY}]. */
export function addBenches(scene, world, RAPIER, benches) {
  if (world) {
    const body = fixedBody(world, RAPIER);
    for (const B of benches) boxCollider(world, RAPIER, body, 0.75, 0.4, 0.3, B.x, (B.y ?? 0) + 0.4, B.z, B.rotY ?? 0, 0.5);
  }
  if (!scene || !benches.length) return;
  const wood = [], iron = [];
  for (const B of benches) {
    const m = new THREE.Matrix4().makeRotationY(B.rotY ?? 0).setPosition(B.x, B.y ?? 0, B.z);
    for (let k = 0; k < 4; k++) wood.push(new THREE.BoxGeometry(1.5, 0.035, 0.09).translate(0, 0.44, -0.16 + k * 0.105).applyMatrix4(m));
    for (let k = 0; k < 3; k++) wood.push(new THREE.BoxGeometry(1.5, 0.08, 0.03).rotateX(-0.2).translate(0, 0.58 + k * 0.11, -0.25 - k * 0.02).applyMatrix4(m));
    for (const sx of [-0.65, 0.65]) {
      iron.push(new THREE.BoxGeometry(0.05, 0.44, 0.05).translate(sx, 0.22, 0.14).applyMatrix4(m));
      iron.push(new THREE.BoxGeometry(0.05, 0.85, 0.05).rotateX(-0.2).translate(sx, 0.42, -0.22).applyMatrix4(m));
      iron.push(new THREE.BoxGeometry(0.05, 0.05, 0.42).translate(sx, 0.42, -0.04).applyMatrix4(m));
      iron.push(new THREE.BoxGeometry(0.05, 0.05, 0.36).translate(sx, 0.62, 0.0).applyMatrix4(m));
    }
  }
  scene.add(shadowed(new THREE.Mesh(mergeAll(wood), woodMaterial())));
  scene.add(shadowed(new THREE.Mesh(mergeAll(iron), new THREE.MeshStandardMaterial({ color: 0x2c3a30, roughness: 0.5, metalness: 0.5 }))));
}

// ===========================================================================
// Lösa krukor som bilarna kan välta
// ===========================================================================

export function addLoosePot(scene, world, RAPIER, { x, z, y = 0, s = 0.7, mass = 0.4 }) {
  const h = 0.38 * s;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y + h / 2 + 0.005, z).setLinearDamping(0.2).setAngularDamping(0.4)
  );
  world.createCollider(
    RAPIER.ColliderDesc.cylinder(h / 2, 0.25 * s).setDensity(0).setMass(mass).setFriction(0.6).setRestitution(0.2)
      .setCollisionGroups(groups(G.PROP)),
    body
  );
  let mesh = null;
  if (scene) {
    const geo = potGeometry().clone().scale(s, s, s).translate(0, -h / 2, 0);
    mesh = shadowed(new THREE.Mesh(geo, potMaterial()));
    scene.add(mesh);
  }
  return { body, mesh, kind: 'pot' };
}

// ===========================================================================
// Pergola med klätterväxter, plankramp, blomsterrabatt och trädgårdsredskap
// ===========================================================================

// Trä med vertexfärg (pergola, plankor) och målad plåt/plast (redskap)
function woodVMaterial() {
  return cached('woodVMat', () => {
    const m = woodMaterial().clone();
    m.vertexColors = true;
    return m;
  });
}
function paintedMaterial() {
  return cached('paintedMat', () => new THREE.MeshStandardMaterial({ roughness: 0.55, vertexColors: true }));
}
function tintGeo(g, [r, gg, b]) {
  const n = (g.index ? g.toNonIndexed() : g);
  const c = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) { c[i] = r; c[i + 1] = gg; c[i + 2] = b; }
  n.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return n;
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * Pergola över banan från (ax, az) till (bx, bz): vita stolpar, balkar och
 * reglar täckta av klätterväxter. Rosor läggs i listan flowers (till addPlants).
 */
export function addPergola(scene, world, RAPIER, { ax, az, bx, bz, clear = 2.6, h = 2.1, flowers = [], bushes = [], seed = 1 }) {
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L, uz = (bz - az) / L; // längs vägen
  const nx = -uz, nz = ux; // tvärs
  const at = (u, v, y = 0) => V3(ax + ux * u + nx * v, y, az + uz * u + nz * v);
  const posts = Math.max(2, Math.round(L / 2.2));
  if (world) {
    const body = fixedBody(world, RAPIER);
    for (let k = 0; k <= posts; k++) for (const s of [-1, 1]) {
      const p = at((L * k) / posts, s * clear);
      boxCollider(world, RAPIER, body, 0.08, h / 2, 0.08, p.x, h / 2, p.z, -Math.atan2(uz, ux));
    }
  }
  if (!scene) return [];
  const r = rng(seed * 7 + 3);
  const white = [0.92, 0.95, 1]; // grånat trä
  const wood = [], vines = [];
  for (let k = 0; k <= posts; k++) for (const s of [-1, 1]) {
    const p = at((L * k) / posts, s * clear);
    wood.push(tintGeo(boxWorldUV(new THREE.BoxGeometry(0.15, h, 0.15), 0.15, h, 0.15, 0.6).translate(p.x, h / 2, p.z), white));
    wood.push(tintGeo(boxWorldUV(new THREE.BoxGeometry(0.24, 0.12, 0.24), 0.24, 0.12, 0.24, 0.6).translate(p.x, 0.06, p.z), mul3(white, 0.9)));
    // Klätterväxt som slingrar sig upp längs stolpen (bladkort)
    for (let y = 0.1; y < h - 0.2; y += 0.55) bushes.push({ x: p.x + (r() - 0.5) * 0.12, z: p.z + (r() - 0.5) * 0.12, y, s: 0.55 + r() * 0.25 });
    flowers.push({ x: p.x, z: p.z, y: h * 0.45 + r() * 0.6, s: 0.55 });
  }
  for (const s of [-1, 1]) wood.push(tintGeo(beam(at(-0.3, s * clear, h + 0.08), at(L + 0.3, s * clear, h + 0.08), 0.12, 0.2), white));
  for (let u = 0; u <= L; u += 0.5) wood.push(tintGeo(beam(at(u, -clear - 0.35, h + 0.24), at(u, clear + 0.35, h + 0.24), 0.07, 0.14), mul3(white, 0.97)));
  // Grönska på taket: tät längs balkarna, glesare över mitten
  for (let u = -0.2; u <= L + 0.2; u += 0.42) {
    for (let v = -clear - 0.3; v <= clear + 0.3; v += 0.45) {
      const edge = Math.abs(v) > clear - 0.6;
      if (!edge && r() < 0.45) continue;
      const p = at(u + (r() - 0.5) * 0.3, v + (r() - 0.5) * 0.3, h + 0.28 + r() * 0.1);
      const k = 0.28 + r() * 0.2;
      for (let q = 0; q < 26; q++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * k * 1.7, n = V3((r() - 0.5) * 1.6, r() < 0.62 ? 1 : -1, (r() - 0.5) * 1.6).normalize();
        vines.push({ p: V3(p.x + Math.cos(a) * d, p.y + (r() - 0.55) * 0.22, p.z + Math.sin(a) * d), n, s: 0.95 });
      }
      if (edge && r() < 0.55) bushes.push({ x: p.x, z: p.z, y: h - 0.45 - r() * 0.3, s: 0.5 + r() * 0.3 });
      if (r() < (edge ? 0.5 : 0.25)) flowers.push({ x: p.x, z: p.z, y: p.y + 0.05, s: 0.5 + r() * 0.2 });
    }
  }
  scene.add(shadowed(new THREE.Mesh(mergeAll(wood, ['position', 'normal', 'uv', 'color']), woodVMaterial())));
  const live = growSprigs(scene, vines, { leaf: 'vine', cell: 4, far: 60, seed: 35 });
  for (const m of live) { m.castShadow = true; m.userData.thin = false; }
  return live;
}
const mul3 = (c, k) => c.map((v) => v * k);

/** Plankor som klär en hoppramp (vägpunkter i0..i1 längs genvägen). */

/** Liten rabatt utan kolliderare (jordyta med stenkant), t.ex. under ett hopp. */
/**
 * Trädgårdsredskap vid starten: skottkärra med jord, vattenkanna och säckar.
 * Allt i lokal ram (x, z, rot), kärran längs lokal +z.
 */
export function addGardenTools(scene, world, RAPIER, { x, z, rot = 0 }) {
  const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z);
  const loc = (lx, lz) => V3(lx, 0, lz).applyMatrix4(M);
  if (world) {
    const body = fixedBody(world, RAPIER);
    const c1 = loc(0, 0), c2 = loc(0.1, -1.4), c3 = loc(0.05, 1.5);
    boxCollider(world, RAPIER, body, 0.36, 0.33, 0.75, c1.x, 0.33, c1.z, rot);
    cylCollider(world, RAPIER, body, 0.18, 0.36, c2.x, 0, c2.z);
    boxCollider(world, RAPIER, body, 0.4, 0.22, 0.35, c3.x, 0.22, c3.z, rot);
  }
  if (!scene) return;
  const paint = [], metal = [], dirt = [];
  const P = (g, col) => paint.push(tintGeo(g.applyMatrix4(M), col));
  const green = [0.2, 0.45, 0.25], red = [0.72, 0.16, 0.12], wood = [0.75, 0.6, 0.42], tyre = [0.08, 0.08, 0.08];
  // Skottkärra: trågformad låda, hjul fram, handtag och ben bak
  const tray = new THREE.CylinderGeometry(0.42, 0.28, 0.36, 4, 1, true).rotateY(Math.PI / 4).scale(0.95, 1, 1.55).translate(0, 0.5, 0.05);
  P(tray, green);
  P(new THREE.BoxGeometry(0.5, 0.03, 0.7).translate(0, 0.33, 0.05), mul3(green, 0.8));
  const soil = new THREE.SphereGeometry(0.36, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.35, 1.6).translate(0, 0.6, 0.05).applyMatrix4(M);
  dirt.push(planarUV(soil, 0.8));
  const wheel = new THREE.TorusGeometry(0.17, 0.06, 8, 20).rotateY(Math.PI / 2).translate(0, 0.2, 0.78);
  P(wheel, tyre);
  P(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10).rotateZ(Math.PI / 2).translate(0, 0.2, 0.78), red);
  for (const s of [-1, 1]) {
    P(beam(V3(s * 0.12, 0.2, 0.78), V3(s * 0.27, 0.42, -0.85), 0.05, 0.05), wood);
    P(new THREE.BoxGeometry(0.04, 0.32, 0.04).translate(s * 0.22, 0.16, -0.32), wood);
    P(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8).rotateX(Math.PI / 2).translate(s * 0.28, 0.43, -0.92), [0.15, 0.15, 0.15]);
  }
  // Vattenkanna i galvaniserad plåt
  const can = (g) => { metal.push(tintGeo(g.translate(0.1, 0, -1.4).applyMatrix4(M), [0.78, 0.8, 0.8])); };
  can(new THREE.CylinderGeometry(0.15, 0.17, 0.32, 18).translate(0, 0.16, 0));
  can(new THREE.TorusGeometry(0.12, 0.018, 6, 14, Math.PI).translate(0, 0.32, 0));
  can(beam(V3(0, 0.08, 0.13), V3(0, 0.38, 0.42), 0.035, 0.035));
  can(new THREE.CylinderGeometry(0.055, 0.03, 0.05, 12).rotateX(-0.9).translate(0, 0.4, 0.45));
  // Jordsäckar och krukor i en trave
  for (const [lx, ly, lz, rz] of [[-0.05, 0.1, 1.4, 0.05], [0.25, 0.1, 1.62, -0.1], [0.08, 0.28, 1.5, 0.15]]) {
    const g = new THREE.SphereGeometry(0.3, 12, 8).scale(1.25, 0.35, 0.75).rotateY(rz).translate(lx, ly, lz);
    P(g, [0.42, 0.32, 0.2]);
  }
  scene.add(shadowed(new THREE.Mesh(mergeAll(paint, ['position', 'normal', 'uv', 'color']), paintedMaterial())));
  scene.add(shadowed(new THREE.Mesh(mergeAll(metal, ['position', 'normal', 'uv', 'color']),
    cached('canMat', () => new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.7, vertexColors: true })))));
  scene.add(shadowed(new THREE.Mesh(mergeAll(dirt), soilMaterial())));
}

/** Trampstenar i gräset längs en genvägs glapp (bara grafik). */

// För delar som bygger vidare på trädgårdens material (stenbron)
export { shadowed, boxCollider, fixedBody, mergeAll };
