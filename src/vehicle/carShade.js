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
  const S = 128, c = document.createElement('canvas'), ctx = c.getContext('2d'); c.width = c.height = S;
  const img = ctx.createImageData(S, S), d = img.data, hit = (x, z, rx, rz) => Math.exp(-((x / rx) ** 2 + (z / rz) ** 2) * 1.4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = Math.abs(i / (S - 1) * 2 - 1), z = Math.abs(j / (S - 1) * 2 - 1);
    // Bilens ytterkant ligger vid 0,45 och 0,5. Mörkt ut dit, sedan mjukt tonande: det är
    // kanten utanför bilen man ser, resten döljer bilen själv.
    const out = Math.min(1, Math.hypot(Math.max(0, x - 0.45), Math.max(0, z - 0.52)) / 0.46);
    const body = 0.84 * (1 - out) ** 1.5, wheel = 0.5 * hit(x - 0.4, z - 0.34, 0.14, 0.16), edge = Math.min(1, (1 - Math.max(x, z)) * 6);
    const k = 255 * (1 - Math.min(0.86, 1 - (1 - body) * (1 - wheel)) * edge), o = (j * S + i) * 4;
    d[o] = d[o + 1] = d[o + 2] = k; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  mat = new THREE.MeshBasicMaterial({ map, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  return mat;
}

export class CarShade {
  constructor(cars) {
    this.items = cars.map((car) => {
      const { wheel, body, susp } = car.vehicle.def, m = new THREE.Mesh(new THREE.PlaneGeometry((wheel.x + wheel.width / 2) * 2 * 2.2, body.halfL * 2 * 2).rotateX(-Math.PI / 2), material());
      m.position.y = (wheel.attachY ?? 0) - (susp.rest - susp.sag) - wheel.radius + 0.012; // vid marken när bilen står på fjädrarna, i bilens eget plan, så den följer ramper och doseringar
      m.renderOrder = 1;
      car.model.root.add(m);
      return { car, m };
    });
  }

  update() { for (const { car, m } of this.items) m.visible = car.vehicle.grounded >= 2; }
}
