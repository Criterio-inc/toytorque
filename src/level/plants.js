import * as THREE from 'three';
import { rng, artCache } from './artKit.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Levande växter i leksaksbilens ögonhöjd, gemensamt för utomhusbanorna:
// material med vind och genomlysning, grästofsar, och utritning i rutor så att
// bara det som syns kostar något. Allt ger vika för bilarna.
// ---------------------------------------------------------------------------

const BEND = 6; // så många bilar böjer gräset samtidigt (de närmaste)
const wind = { time: { value: 0 }, cars: { value: Array.from({ length: BEND }, () => new THREE.Vector3(0, -99, 0)) }, eye: { value: new THREE.Vector3() }, car: { value: new THREE.Vector3() } };

// Material för allt som växer. Vertexattributet tip är 0 vid roten och 1 i toppen.
// Solljus genom strået: starkast när man tittar mot solen.
// soft: hur mycket växten ger vika för bilar (1 gräs, 0 häck).
export function plantMaterial(key, { through = 1.5, sway = 1, soft = 1, dark = 0.3 } = {}) {
  return cached('plant' + key, () => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: wind.time, uCars: wind.cars, uEye: wind.eye, uCar: wind.car });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float tip; varying float vTip; uniform float uTime; uniform vec3 uCars[${BEND}], uEye, uCar;`)
        // Normalen pekar mest uppåt: då ljussätts gräset som en mjuk yta i stället för som tusen blad
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal * vec3(0.55, 0.3, 0.55) + vec3(0.0, 0.85, 0.0));')
        .replace('#include <project_vertex>', `
          vTip = tip;
          vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float k = tip * tip, high = max(0.0, wp.y - root.y);
          float gust = sin(uTime * 0.9 - root.x * 0.35 - root.z * 0.22) * 0.5 + 0.5;
          vec2 w = vec2(sin(uTime * 2.1 + root.x * 1.7 + root.z), cos(uTime * 1.7 + root.z * 1.9)) * 0.045 + vec2(0.11, 0.05) * gust;
          wp.xz += w * k * high * ${(3.2 * sway).toFixed(2)};
          for (int i = 0; i < ${BEND}; i++) {
            vec2 d = root.xz - uCars[i].xz; float l = length(d);
            float p = (1.0 - smoothstep(0.12, 0.5, l)) * step(abs(root.y - uCars[i].y), 0.7);
            wp.xz += (l > 0.001 ? d / l : vec2(1.0, 0.0)) * p * k * min(high, 0.3) * ${(1.1 * soft).toFixed(2)};
            wp.y -= p * high * ${(0.72 * soft).toFixed(2)} * tip;
          }
          // Fri sikt: strån mellan kameran och bilen fälls ihop, annars täcker ett enda strå halva bilden
          vec2 ab = uCar.xz - uEye.xz, ap = root.xz - uEye.xz;
          float along = clamp(dot(ap, ab) / max(dot(ab, ab), 0.01), 0.0, 1.0);
          float clear = smoothstep(0.16, 0.5, length(ap - ab * along)) * smoothstep(0.25, 0.95, length(ap));
          wp.y = root.y + (wp.y - root.y) * mix(0.16, 1.0, clear);
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <worldpos_vertex>', '#if defined(USE_SHADOWMAP) || defined(USE_ENVMAP)\nvec4 worldPosition = wp;\n#endif');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTip;')
        // Bladens baksida ska inte vändas mot marken: normalen är vald för ytan, inte för det enskilda strået
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `
          #if NUM_DIR_LIGHTS > 0
            float back = pow(max(0.0, dot(normalize(-vViewPosition), directionalLights[0].direction)), 3.0);
            outgoingLight += reflectedLight.directDiffuse * back * ${through.toFixed(2)} * vTip;
          #endif
          outgoingLight *= mix(${dark.toFixed(2)}, 1.12, smoothstep(0.0, 0.75, vTip)); // mörkt nere mellan stråna
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'plant' + key + through + sway + soft + dark;
    return m;
  });
}

// En tofs: strån som breder ut sig från en punkt, höjden 1 (skalas per instans)
// levels: strånas höjdnivåer, färre för kort gräs som ritas i stora mängder
export function tuftGeo(seed, blades, { spread = 0.1, width = 0.0042, lean = 0.42, bend = 0.6, levels = [[0, 1], [0.38, 0.95], [0.72, 0.62], [1, 0]] } = {}) {
  const r = rng(seed), pos = [], nor = [], col = [], tip = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * spread, bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    const dir = a + (r() - 0.5) * 2.2, L = lean * (0.3 + r()), h = 0.5 + r() * 0.5, w = width * (0.7 + r() * 0.6);
    const sx = -Math.sin(dir), sz = Math.cos(dir), base = pos.length / 3;
    const warm = r(), c = warm < 0.2 ? [1.35, 1.0, 0.75] : [0.6 + warm * 0.34, 0.84 + r() * 0.16, 0.36 + r() * 0.18];
    // Fyra nivåer: rot, två knän och spets. Höjden är i enheter av tofsens höjd, bredd och lutning i meter.
    for (const [t, ww] of levels) {
      const o = L * bend * t * t, y = h * (t - 0.16 * L * t * t);
      for (const s of ww ? [-1, 1] : [0]) {
        pos.push(bx + Math.cos(dir) * o + sx * w * ww * s, y, bz + Math.sin(dir) * o + sz * w * ww * s);
        nor.push(Math.cos(dir) * 0.8 + sx * s * 0.6, 0.35, Math.sin(dir) * 0.8 + sz * s * 0.6);
        col.push(...c); tip.push(t * h);
      }
    }
    for (let l = 0; l < levels.length - 1; l++) { const q = base + l * 2; idx.push(q, q + 1, q + 2); if (l < levels.length - 2) idx.push(q + 1, q + 3, q + 2); }
  }
  return geo(pos, nor, col, tip, idx);
}

export function geo(pos, nor, col, tip, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(idx);
  return g;
}

// Lövkort (kvistar med alfa): normalen är vald för kronan, och solen lyser igenom
export function leafCardMaterial(map, { through = 0.16 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          float back = pow(max(0.0, dot(normalize(-vViewPosition), directionalLights[0].direction)), 2.0);
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * back * ${through.toFixed(3)}; // solen lyser igenom kronan
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'leafcard' + through;
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// Instanser i rutor: rutor utanför bild eller för långt bort ritas inte alls, och
// tofsarna ligger i slumpad ordning så att en avlägsen ruta kan ritas med färre.
// Varje föremål: {x, y, z, s, h, c} och vridning som rx/ry/rz eller färdig kvaternion q.
export function patches(scene, geometry, material, list, { cell = 6, far = 34, thin = true, cast = false } = {}) {
  const map = new Map(), out = [];
  for (const it of list) { const k = `${Math.floor(it.x / cell)},${Math.floor(it.z / cell)}`; (map.get(k) || map.set(k, []).get(k)).push(it); }
  for (const items of map.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach((it, i) => {
      it.q ? _q.copy(it.q) : _q.setFromEuler(_e.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0));
      mesh.setMatrixAt(i, _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(it.s ?? 1, it.h ?? it.s ?? 1, it.s ?? 1)));
      mesh.setColorAt(i, _c.setRGB(...(it.c ?? [1, 1, 1])));
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true; mesh.castShadow = cast;
    mesh.userData.full = items.length; mesh.userData.far = far; mesh.userData.thin = thin;
    scene.add(mesh); out.push(mesh);
  }
  return out;
}

// Körs varje bildruta: vinden, bilarna som böjer gräset, och vilka rutor som ritas
export function plantTick(meshes) {
  const v = new THREE.Vector3();
  return (t, game) => {
    wind.time.value = t;
    const eye = wind.eye.value.copy(game.camera.position);
    wind.car.value.copy(game.p1 ? game.p1.model.root.position : eye);
    const near = game.cars.map((c) => c.model.root.position).sort((a, b) => a.distanceToSquared(eye) - b.distanceToSquared(eye));
    for (let i = 0; i < BEND; i++) near[i] ? wind.cars.value[i].copy(near[i]) : wind.cars.value[i].set(0, -99, 0);
    for (const m of meshes) {
      const b = m.boundingSphere, d = v.copy(b.center).distanceTo(eye) - b.radius, F = m.userData.far;
      m.visible = d < F;
      if (m.visible && m.userData.thin) m.count = Math.max(1, Math.ceil(m.userData.full * (d < 7 ? 1 : 1 - 0.72 * Math.min(1, (d - 7) / (F - 7)))));
    }
  };
}
