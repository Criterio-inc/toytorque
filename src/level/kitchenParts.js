import { roomCtx } from './roomKit.js';
import { MATERIALS } from './kitchenSurface.js';

// Kökets byggdelar är de gemensamma (roomKit.js) med Kökets egna material
export { box, pad, cyl, rgb, contact, fade, solid, place, rod, lathe, orient, frame } from './roomKit.js';
export const kctx = (scene, world, RAPIER, night = false) => roomCtx(scene, world, RAPIER, MATERIALS, night);
