import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Mjuk skugga under bilarna på inomhusbanor (level.indoor). Inomhus når solen
// bara golvet genom fönstren, och utan den här ser bilarna ut att sväva i
// resten av rummet. Den är en bild som multipliceras med golvet: mörkast
// under däcken och mitt under bilen. Kostar ett ritanrop per bil.
// ---------------------------------------------------------------------------

let mat = null;
function material() {
  if (mat) return mat;
  const S = 128, d = new Uint8Array(S * S * 4), hit = (x, z, rx, rz) => Math.exp(-((x / rx) ** 2 + (z / rz) ** 2) * 1.4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = Math.abs(i / (S - 1) * 2 - 1), z = Math.abs(j / (S - 1) * 2 - 1);
    // Bilden är 1,7 bilar bred och lång: hjulen sitter vid 0,55 i båda leden
    const body = 0.72 * hit(x, z, 0.52, 0.66), wheel = 0.6 * hit(x - 0.54, z - 0.42, 0.13, 0.17), edge = Math.min(1, (1 - Math.max(x, z)) * 6);
    const k = 255 * (1 - Math.min(0.86, 1 - (1 - body) * (1 - wheel)) * edge), o = (j * S + i) * 4;
    d[o] = d[o + 1] = d[o + 2] = k; d[o + 3] = 255;
  }
  const map = new THREE.DataTexture(d, S, S);
  map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  mat = new THREE.MeshBasicMaterial({ map, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  return mat;
}

export class CarShade {
  constructor(cars) {
    this.items = cars.map((car) => {
      const { wheel, body } = car.vehicle.def, m = new THREE.Mesh(new THREE.PlaneGeometry(wheel.x * 2 * 1.85, body.halfL * 2 * 1.75).rotateX(-Math.PI / 2), material());
      m.position.y = -(wheel.radius - (wheel.attachY ?? 0)) + 0.012; // i bilens eget plan, så den följer ramper och doseringar
      m.renderOrder = 1;
      car.model.root.add(m);
      return { car, m };
    });
  }

  update() { for (const { car, m } of this.items) m.visible = car.vehicle.grounded >= 2; }
}
