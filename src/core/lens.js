import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// ---------------------------------------------------------------------------
// Kameralins: skärpedjup och rörelseoskärpa, som när man filmar en liten bil
// på nära håll. Skärpan ligger på bilen och det som är långt bort eller alldeles
// framför linsen blir mjukt, vilket är det som får världen att kännas stor och
// bilen liten. Rörelseoskärpan räknas ur djupet: varje punkt dras ut längs den
// väg den rört sig i bild sedan förra bildrutan. Bilarna rör sig med kameran
// och hålls skarpa.
//
// Passet ritar scenen själv, i en egen buffert med kantutjämning och djup
// (tunna grässtrån flimrar utan den), och ersätter då RenderPass.
// ---------------------------------------------------------------------------

export const MAX_CARS = 8;
const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const depthFns = `
  uniform float near, far;
  float viewZ(float d) { return near * far / (far - d * (far - near)); }`;

// Halva upplösningen: färg och oskärpans storlek (i andel av bildhöjden, minus = framför skärpan)
const PREP = `
  uniform sampler2D tScene, tDepth; uniform vec2 texel; uniform float focus, aperture, maxCoc, hold;
  varying vec2 vUv; ${depthFns}
  float coc(vec2 uv) {
    float z = viewZ(texture2D(tDepth, uv).r);
    float d = z - focus; d = sign(d) * max(0.0, abs(d) - hold) * (d < 0.0 ? 0.4 : 1.0); // milt i förgrunden, annars tappar marken sin struktur
    return clamp(aperture * d / z, -maxCoc, maxCoc);
  }
  void main() {
    vec3 c = vec3(0.0); float w = 0.0, k = 1e3;
    for (int i = 0; i < 4; i++) {
      vec2 uv = vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * texel;
      vec3 s = min(texture2D(tScene, uv).rgb, vec3(7.0));
      float ww = 1.0 / (1.0 + 0.15 * max(s.r, max(s.g, s.b)));
      c += s * ww; w += ww;
      float q = coc(uv); if (abs(q) < abs(k)) k = q; // den skarpaste vinner, annars får bilen en suddig kant
    }
    gl_FragColor = vec4(c / w, k);
  }`;

// Oskärpan: prover i en växande spiral. En punkt bidrar bara om dess egen
// oskärpa når hit, så att skarpa saker inte kletar ut sig i bakgrunden.
const GATHER = `
  uniform sampler2D tHalf; uniform vec2 texel; uniform float height, maxCoc;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tHalf, vUv);
    float mine = abs(c.a) * height, reach = maxCoc * height;
    vec3 acc = c.rgb; float tot = 1.0, spread = mine;
    float r = 1.0, a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
    for (int i = 0; i < 44; i++) {
      if (r > reach) break;
      a += 2.39996;
      vec4 s = texture2D(tHalf, vUv + vec2(cos(a), sin(a)) * r * texel);
      float size = abs(s.a) * height;
      if (s.a > c.a) size = min(size, mine * 2.0);
      float m = smoothstep(r - 0.7, r + 0.7, size);
      acc += mix(acc / tot, s.rgb, m); tot += 1.0;
      if (s.a < 0.0) spread = max(spread, size * m);
      r += 1.25 / r;
    }
    gl_FragColor = vec4(acc / tot, spread / height);
  }`;

// Full upplösning: skarp bild där det är skarpt. Alfa blir 1 på bilarna.
const MIX = `
  uniform sampler2D tScene, tBlur, tDepth; uniform float focus, aperture, maxCoc, hold, height;
  uniform mat4 unproj; uniform vec3 cars[${MAX_CARS}], ups[${MAX_CARS}], sides[${MAX_CARS}]; uniform int carN;
  varying vec2 vUv; ${depthFns}
  void main() {
    float d = texture2D(tDepth, vUv).r, z = viewZ(d);
    float q = z - focus; q = max(0.0, abs(q) - hold) * (q < 0.0 ? 0.4 : 1.0);
    vec4 b = texture2D(tBlur, vUv);
    float c = max(min(aperture * abs(q) / z, maxCoc), b.a) * height;
    vec3 col = mix(min(texture2D(tScene, vUv).rgb, vec3(12.0)), b.rgb, smoothstep(0.5, 2.2, c));
    vec4 w = unproj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); w.xyz /= w.w;
    float car = 0.0;
    for (int i = 0; i < ${MAX_CARS}; i++) {
      if (i >= carN) break;
      vec3 o = w.xyz - cars[i];
      // Räknat i bilens egen lutning. Längst ner räknas bara det som ligger mellan hjulen, annars blir marken bredvid bilen skarp.
      float h = dot(o, ups[i]), a = dot(o, sides[i]), f = length(o - ups[i] * h - sides[i] * a);
      if (dot(o, o) < 0.125 && (h > -0.03 || (h > -0.11 && abs(a) < 0.19 && f < 0.25))) car = 1.0;
    }
    gl_FragColor = vec4(col, car);
  }`;

const MOTION = `
  uniform sampler2D tMix, tDepth; uniform mat4 unproj, prev; uniform float shutter, aspect;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tMix, vUv);
    if (shutter > 0.0 && c.a < 0.5) {
      vec4 w = unproj * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).r * 2.0 - 1.0, 1.0);
      vec4 p = prev * vec4(w.xyz / w.w, 1.0);
      vec2 v = (vUv - (p.xy / p.w * 0.5 + 0.5)) * shutter;
      float l = length(v * vec2(aspect, 1.0));
      if (p.w > 0.0 && l > 0.0006) {
        v *= min(1.0, 0.045 / l);
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
        vec3 acc = c.rgb; float n = 1.0;
        for (int i = 0; i < 8; i++) {
          vec4 s = texture2D(tMix, vUv - v * ((float(i) + 0.5 + j) / 8.0 - 0.5));
          float k = 1.0 - s.a; acc += s.rgb * k; n += k;
        }
        c.rgb = acc / n;
      }
    }
    gl_FragColor = vec4(c.rgb, 1.0);
  }`;

const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const U = (value) => ({ value });

export class LensPass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene; this.camera = camera;
    this.needsSwap = true;
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.full = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.half = new THREE.WebGLRenderTarget(1, 1, half);
    this.blur = new THREE.WebGLRenderTarget(1, 1, half);
    this.mixed = new THREE.WebGLRenderTarget(1, 1, half);
    // Delade värden: samma objekt i flera shaders, så de sätts på ett ställe
    const s = this.u = {
      near: U(0.03), far: U(200), focus: U(1.2), aperture: U(0.012), maxCoc: U(0.014), hold: U(0.3), height: U(500),
      unproj: U(new THREE.Matrix4()), prev: U(new THREE.Matrix4()), shutter: U(0), aspect: U(1),
      cars: U(Array.from({ length: MAX_CARS }, () => new THREE.Vector3())), ups: U(Array.from({ length: MAX_CARS }, () => new THREE.Vector3(0, 1, 0))), sides: U(Array.from({ length: MAX_CARS }, () => new THREE.Vector3(1, 0, 0))), carN: U(0),
      tScene: U(this.full.texture), tDepth: U(this.full.depthTexture), tHalf: U(this.half.texture), tBlur: U(this.blur.texture), tMix: U(this.mixed.texture),
      texel: U(new THREE.Vector2()), texelHalf: U(new THREE.Vector2()), heightHalf: U(250),
    };
    const { near, far, focus, aperture, maxCoc, hold, tScene, tDepth } = s;
    this.quads = {
      prep: new FullScreenQuad(mat(PREP, { tScene, tDepth, near, far, focus, aperture, maxCoc, hold, texel: s.texel })),
      gather: new FullScreenQuad(mat(GATHER, { tHalf: s.tHalf, texel: s.texelHalf, height: s.heightHalf, maxCoc })),
      mix: new FullScreenQuad(mat(MIX, { tScene, tDepth, tBlur: s.tBlur, near, far, focus, aperture, maxCoc, hold, height: s.height, unproj: s.unproj, cars: s.cars, ups: s.ups, sides: s.sides, carN: s.carN })),
      motion: new FullScreenQuad(mat(MOTION, { tMix: s.tMix, tDepth, unproj: s.unproj, prev: s.prev, shutter: s.shutter, aspect: s.aspect })),
    };
    this.opts = {};
    this._vp = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._t = 0;
  }

  // look.lens i nivådatan: blur (oskärpans styrka), max (tak, andel av bildhöjden), hold (skarpt område kring bilen, m), motion
  setLook({ blur = 0.011, max = 0.0105, hold = 0.45, motion = 0.22 } = {}) {
    this.u.aperture.value = blur; this.u.maxCoc.value = max; this.u.hold.value = hold;
    this.motion = motion;
  }

  // Skärpan läggs på `target` och bilarna (deras rotobjekt) hålls utanför rörelseoskärpan
  setFocus(target, cars) {
    const want = Math.max(0.35, this._pos.setFromMatrixPosition(this.camera.matrixWorld).distanceTo(target));
    const f = this.u.focus;
    f.value += (want - f.value) * (Math.abs(want - f.value) > 3 ? 1 : 0.25);
    const n = Math.min(MAX_CARS, cars.length);
    for (let i = 0; i < n; i++) { this.u.cars.value[i].copy(cars[i].position); this.u.ups.value[i].set(0, 1, 0).applyQuaternion(cars[i].quaternion); this.u.sides.value[i].set(1, 0, 0).applyQuaternion(cars[i].quaternion); }
    this.u.carN.value = n;
  }

  setSize(w, h) {
    this.full.setSize(w, h); this.mixed.setSize(w, h);
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.half.setSize(hw, hh); this.blur.setSize(hw, hh);
    this.u.texel.value.set(1 / w, 1 / h); this.u.texelHalf.value.set(1 / hw, 1 / hh);
    this.u.height.value = h; this.u.heightHalf.value = hh; this.u.aspect.value = w / h;
  }

  render(renderer, writeBuffer) {
    const { camera } = this, u = this.u;
    renderer.setRenderTarget(this.full);
    renderer.clear();
    renderer.render(this.scene, camera);
    u.near.value = camera.near; u.far.value = camera.far;
    this._vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.unproj.value.copy(this._vp).invert();
    // Slutartiden är en fast tid, inte en andel av bildrutan: då ser 30 och 120 bilder i sekunden lika ut.
    // Ett klipp (kameran flyttas direkt) ska inte bli ett streck.
    const now = performance.now(), dt = now - this._t; this._t = now;
    const x = this._pos.setFromMatrixPosition(camera.matrixWorld), jump = this._last ? x.distanceTo(this._last) : 9;
    (this._last ||= new THREE.Vector3()).copy(x);
    u.shutter.value = jump > 1.5 || dt > 120 ? 0 : this.motion * Math.min(2, 16.7 / Math.max(4, dt));
    const draw = (q, target) => { renderer.setRenderTarget(target); this.quads[q].render(renderer); };
    draw('prep', this.half);
    draw('gather', this.blur);
    draw('mix', this.mixed);
    draw('motion', this.renderToScreen ? null : writeBuffer);
    u.prev.value.copy(this._vp);
  }

  dispose() {
    for (const t of [this.full, this.half, this.blur, this.mixed]) t.dispose();
    for (const q of Object.values(this.quads)) { q.material.dispose(); q.dispose(); }
  }
}
