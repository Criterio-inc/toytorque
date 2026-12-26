import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
import { artCache } from './artKit.js';

const cached = artCache();

// ---------------------------------------------------------------------------
// Saker i terrängen på öppna banor: sådant som finns på platsen på riktigt och
// som en leksaksbil kan köra över eller igenom. Spelaren väljer själv om den
// tar dem. Datorförarna håller sin linje.
//   addSewerPipe   avloppsrör som ligger på en byggplats
// Regeln: ställ aldrig ut något bara för att det är roligt att köra i. Det ska
// vara något som naturligt finns där banan utspelar sig.
// rot är färdriktningen genom föremålet (0 = mot +z, som bilarnas heading).
// Fungerar utan scen (bara fysik), så att testerna får samma hinder som spelet.
// ---------------------------------------------------------------------------

function plankTexture() {
  return cached('plank', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#c79a5e'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `rgba(${90 + (i * 37) % 60},${60 + (i * 23) % 40},30,0.22)`;
      g.fillRect(i * 32, 0, 30, 256);
      g.fillStyle = 'rgba(60,35,15,0.55)'; g.fillRect(i * 32 + 30, 0, 2, 256);
    }
    for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(70,45,20,${0.05 + (k % 7) * 0.012})`; g.fillRect((k * 53) % 256, (k * 97) % 256, 1, 6 + (k % 9)); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

const mats = {
  plank: () => cached('m.plank', () => new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.8 })),
  stripe: () => cached('m.stripe', () => new THREE.MeshStandardMaterial({ color: 0xe2792a, roughness: 0.6 })),
  concrete: () => cached('m.concrete', () => new THREE.MeshStandardMaterial({ color: 0x9c9d98, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
  grass: () => cached('m.grass', () => new THREE.MeshStandardMaterial({ color: 0x5f9a3c, roughness: 1 })),
  plastic: (c) => cached('m.plastic' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, side: THREE.DoubleSide })),
};

const fixed = (world, RAPIER) => world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
const place = (mesh, x, y, z, rot) => { mesh.position.set(x, y, z); mesh.rotation.y = rot; mesh.castShadow = mesh.receiveShadow = true; return mesh; };

/** Plywoodramp: w bred, l lång, h hög i bakkanten. Bilen kör upp i riktningen rot. */

/** Gräskulle: en mjuk rund kulle med radien r och höjden h. Bilen lättar över krönet. */

/** Betongplatta i marknivå (bara grafik): underlaget på en skejtyta. w tvärs, l längs rot. */

// Ett rör som ligger på marken och går att köra igenom. Fysiken är ett valv av väggbitar
// över marken (bilen kör på marken inuti). full ritar röret som en hel cylinder, lite
// nedsjunken, i stället för ett halvt valv.
function tube(scene, world, RAPIER, { x, z, y = 0, rot = 0, len, r, t, color, ends, full = false }) {
  const N = 9; // väggbitar runt valvet
  if (world) {
    const body = fixed(world, RAPIER);
    const sx = Math.cos(rot), sz = -Math.sin(rot); // tvärs färdriktningen
    for (let k = 0; k < N; k++) {
      const a = (k + 0.5) / N * Math.PI;            // 0 = höger sida vid marken, π = vänster
      const cx = Math.cos(a) * (r + t / 2), cy = Math.sin(a) * (r + t / 2);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, a - Math.PI / 2, 'YXZ'));
      world.createCollider(
        RAPIER.ColliderDesc.cuboid((Math.PI * (r + t)) / N / 2 + 0.01, t / 2, len / 2)
          .setTranslation(x + sx * cx, y + cy, z + sz * cx).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
          .setFriction(0.5).setCollisionGroups(groups(G.WORLD)), body);
    }
  }
  if (!scene) return;
  const grp = new THREE.Group();
  const arc = full ? [0, Math.PI * 2] : [Math.PI / 2, Math.PI];
  const shell = (rad) => new THREE.CylinderGeometry(rad, rad, len, 24, 1, true, ...arc).rotateX(Math.PI / 2);
  grp.add(new THREE.Mesh(shell(r), mats.plastic(color)), new THREE.Mesh(shell(r + t), mats.plastic(color)));
  for (const s of [1, -1]) { // röda kanter i ändarna
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.01, r + t + 0.04, 24, 1, 0, full ? Math.PI * 2 : Math.PI), mats.plastic(ends));
    ring.position.z = s * len / 2;
    grp.add(ring);
  }
  grp.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  scene.add(place(grp, x, y, z, rot));
}

/** Krypgång på en lekplats: ett kort plaströr i glad färg. */

/** Betongrör som ligger på en byggplats i väntan på att grävas ner: ett avloppsrör att köra igenom. */
export function addSewerPipe(scene, world, RAPIER, { len = 6, r = 0.85, t = 0.1, ...o }) {
  tube(scene, world, RAPIER, { ...o, len, r, t, color: 0xa9a8a2, ends: 0x8f8e88, full: true });
}
