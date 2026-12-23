import * as THREE from 'three';
import { tradgarden } from './tradgarden.js';
import { addStoneBridge } from './stoneBridge.js';
import { terrainGeometry } from './terrain.js';
import { makeMudPath, soilMaterial } from './mudArt.js';
import { growMeadow, scatterStones, scatterLeaves, addBirches, addSplitFence, addCottage, addForestEdge } from './meadowArt.js';
import { plantTick } from './plants.js';
import { rng } from './artKit.js';

// ---------------------------------------------------------------------------
// Ängen: stilprov för ett mer verklighetstroget utseende (startas med
// ?level=angen i utvecklingsläget). En traktorstig genom en sensommaräng i låg
// kvällssol, sedd i bilens ögonhöjd. Dragningen är lånad från Trädgården tills
// vidare; blir utseendet godkänt får banan en egen.
// ---------------------------------------------------------------------------

const SIZE = 86;

export const angen = {
  ...tradgarden,
  id: 'angen',
  name: 'Ängen',
  layout: 1,
  evening: false,
  sky: 0xe9dcc4,
  fog: { near: 9, far: 165, color: 0xe6d3b4 },
  trackTheme: { ...tradgarden.trackTheme, road: '#6b5138', roadRough: 0.95, embank: 0x4b5a26 },
  skyGradient: [0x9fb9cf, 0xf3dfba, 0xd9c49c],
  skyDome: { top: 0x5f9fd8, horizon: 0xffdca0, cloud: 0xfff4e2, cloudShade: 0xd8c0a8, coverage: 0.36, sunSize: 0.0009 },
  dust: 0x7a6145,
  look: {
    ao: 0, bloom: 0.3, saturation: 1.05, contrast: 1.07, warmth: 0.014, vignette: 0.16, speedBlur: 0, sharpen: 0.1,
  },
  lighting: {
    // Solen står lågt snett framför startrakan: motljus genom gräset och långa skuggor mot bilen
    sun: { color: 0xffd49a, intensity: 5.2, offset: [-17, 12, 24] },
    hemi: { sky: 0xbcd0e6, ground: 0x6a5a38, intensity: 1.15 },
    shadow: { range: 15, size: 3072 },
    exposure: 1.06,
    envIntensity: 0.75,
    envFromSky: true,
  },

  environment({ scene, world, RAPIER, track }) {
    const gy = (x, z) => track.ground.heightAt(x, z), half = SIZE / 2, r = rng(303);
    const roadDist = (x, z) => Math.sqrt(track.nearest(x, z).d2);
    const onBridge = (x, z) => { const n = track.nearest(x, z); return track.isBridge[n.index] && n.d2 < (track.roadHalf + 0.4) ** 2; };
    if (scene) {
      const g = terrainGeometry(track.ground, 1);
      g.setAttribute('lane', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
      const land = new THREE.Mesh(g, soilMaterial());
      land.receiveShadow = true;
      const outer = new THREE.Mesh(new THREE.RingGeometry(half - 0.5, 190, 48, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7d8440, roughness: 1 }));
      outer.position.y = -0.03;
      scene.add(land, outer);
    }
    makeMudPath(scene, track);
    addStoneBridge(scene, world, RAPIER, track);

    // Gärdesgården runt ängen håller bilarna kvar
    const E = half - 1.2;
    addSplitFence(scene, world, RAPIER, [
      { ax: -E, az: -E, bx: E, bz: -E }, { ax: E, az: -E, bx: E, bz: E }, { ax: E, az: E, bx: -E, bz: E }, { ax: -E, az: E, bx: -E, bz: -E },
    ], gy);

    // Björkar: några nära stigen så att skuggorna faller över den, fler längs gärdesgården
    const trees = [];
    for (let k = 0; k < 900 && trees.length < 34; k++) {
      const rim = trees.length > 13, x = (r() - 0.5) * (SIZE - 6), z = (r() - 0.5) * (SIZE - 6), d = roadDist(x, z);
      if (d < track.roadHalf + 1.7 || (!rim && d > 6) || (rim && Math.max(Math.abs(x), Math.abs(z)) < half - 6)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < (rim ? 4 : 7))) continue;
      trees.push({ x, z, y: gy(x, z), s: 0.8 + r() * 0.4 });
    }
    addBirches(scene, world, RAPIER, trees);
    addForestEdge(scene);
    addCottage(scene, { x: -27, z: 56, ry: 0.2, w: 15, d: 9, h: 5.6 });
    addCottage(scene, { x: 56, z: 18, ry: 1.3, w: 12, d: 8, h: 4.4 });

    const meshes = [
      ...growMeadow(scene, { size: SIZE - 2, roadHalf: track.roadHalf, ground: gy, roadDist, onBridge }),
      ...scatterStones(scene, world, RAPIER, { track, ground: gy, onBridge }),
      ...scatterLeaves(scene, { track, ground: gy, onBridge }),
    ];
    if (scene) scene.userData.tick = plantTick(meshes);
    return [];
  },
};
