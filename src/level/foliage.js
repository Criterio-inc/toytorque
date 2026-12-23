import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Stammar och grenar: ren geometri, inga bildfiler. Används av utomhusbanornas träd.
// ---------------------------------------------------------------------------

// Klotgeometrin har egna hörn per triangel, vilket ger platta fasetter.
// Här får hörn på samma plats dela normal så att ytan ser rund ut.
export function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  const acc = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  const keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = keys[i] = key(i);
    const a = acc.get(k) || acc.set(k, [0, 0, 0]).get(k);
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  for (let i = 0; i < p.count; i++) {
    const a = acc.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1;
    n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  return g;
}

// Rund, avsmalnande gren eller stam mellan två punkter
export function limb(ax, ay, az, bx, by, bz, ra, rb, seg = 7) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(rb, ra, len, seg, 1, true).translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()));
  return g.translate(ax, ay, az);
}

// Stam som vidgas mot roten, med UV i meter så att barken inte dras ut
export function trunkGeo(rTop, rBase, h, seg = 14) {
  const g = new THREE.CylinderGeometry(rTop, rBase, h, seg, 8, true).translate(0, h / 2, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, 1 - p.getY(i) / (h * 0.22));
    const k = 1 + 0.75 * t * t;
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h * 0.4);
  }
  g.computeVertexNormals();
  return g;
}
