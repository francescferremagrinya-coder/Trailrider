import * as THREE from '../vendor/three.min.js';
// Fase realista (prova): models suaus, materials físics i llum d'entorn

// adhesius i detalls que es dibuixen al material segons la posició de la peça
const DECOR = `
float sg(float a, float b, float x){ float w = fwidth(x) * .8 + 1e-6; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }
float up(float a, float x){ float w = fwidth(x) * .8 + 1e-6; return smoothstep(a - w, a + w, x); }
float hs(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
void decor(int kind, vec3 p, vec3 n, inout vec3 c, inout float ro, inout float me, inout vec3 glow){
  if (kind == 1 && abs(n.x) > .35) {
    // franja de blocs vermells de la carena i el dipòsit
    vec2 q = vec2(p.z + 1.17, p.y - .872); float ca = cos(.40), sa = sin(.40);
    vec2 a = vec2(q.x * ca + q.y * sa, -q.x * sa + q.y * ca);
    float on = sg(-.105, .115, a.x), band = sg(-.027, .027, a.y) * on * step(p.z, -.99) * step(p.y, .985);
    if (p.z < -1.0) { float ln = (sg(-.036, -.031, a.y) + sg(.031, .036, a.y)) * on; c = mix(c, vec3(.012), ln); float gap = fract((a.x + .105) / .055); c = mix(c, vec3(.32, .006, .014), band * sg(.07, .93, gap)); ro = mix(ro, .38, band); }
    vec2 t = vec2(p.z + .945, p.y - .985); vec2 b = vec2(t.x * ca + t.y * sa, -t.x * sa + t.y * ca); b.x += b.y * .5;
    if (p.z > -1.09 && p.z < -.80 && p.y > .9) { float o2 = sg(-.105, -.005, b.x), b2 = sg(-.017, .024, b.y); c = mix(c, vec3(.012), sg(-.105, .10, b.x) * (sg(-.024, -.020, b.y) + sg(.028, .032, b.y)) * step(b.x, .0)); c = mix(c, vec3(.32, .006, .014), o2 * b2 * sg(.08, .92, fract((b.x + .105) / .05))); c = mix(c, vec3(.014), sg(.004, .118, b.x) * b2); 
      float tx = (b.x - .022) / .080; if (p.x > 0.) tx = 1. - tx; float ty = (b.y + .006) / .017; if (tx > 0. && tx < 1. && ty > 0. && ty < 1.) { float k = fract(tx * 6.), l = floor(tx * 6.); float g = max(step(k, .24), max(step(.76, ty) * step(k, .78), max((l == 0. ? 0. : step(ty, .24) * step(k, .78)), l == 2. ? 0. : step(abs(ty - .5), .12) * step(k, .7)))); if (l == 0.) g = max(step(.76, ty) * step(k, .8), step(abs(k - .4), .13)); if (l == 2.) g = max(step(k, .22), max(step(abs(k - .68), .11), step(abs(ty - 1. + k), .16))); if (l == 4.) g = max(g, step(abs(k - .68), .11) * step(.5, ty)); c = mix(c, vec3(.8), g); } }
  }
  else if (kind == 2) { float r = length(p.yz - (p.z < -1.2 ? vec2(.365, -1.5) : vec2(0.))), a = atan(p.y - (p.z < -1.2 ? .365 : 0.), p.z + (p.z < -1.2 ? 1.5 : 0.)), q = r / .0135, ring = floor(q), k = fract(a / 6.2832 * 28. + ring * .37); if (length(vec2((k - .5) * r * 6.2832 / 28., (fract(q) - .5) * .0135)) < .0042) discard; ro = .24; }
  else if (kind == 3) { float e = abs(p.x); c = vec3(.55); float d = min(length(vec2(p.x, p.y - 1.02)), length(vec2(p.x, p.y - 1.115))); glow = vec3(1., .93, .78) * (smoothstep(.045, .0, d) * 3.5 + .10); me = .9; ro = .05 + .25 * step(.5, fract(p.x * 45.)); float gr = max(step(.86, fract(p.x * 32. + .43)), step(.88, fract(p.y * 32.))); c *= 1. - gr; glow *= 1. - gr; }
  else if (kind == 5) { float ca = .90, sa = .43; vec2 q = vec2(p.x, (p.y - .655) * ca - (p.z - .445) * sa); if (n.z > .2) { float b = sg(-.114, .114, q.x) * sg(-.079, .079, q.y); c = mix(vec3(.02), vec3(.82), b); c = mix(c, vec3(.0, .05, .32), step(q.x, -.086) * b); } }
  else if (kind == 6) { float s = step(.12, fract(p.y * 55.)); glow = vec3(.55, .008, .008) * mix(.25, 1., s * smoothstep(.055, .0, abs(p.x) - .008)) ; }
}`;
export const pulse = { value: 1 };
export function material(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1, ...extra });
  m.onBeforeCompile = (s) => {
    s.uniforms.frenada = pulse;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mat; attribute float tipus; varying vec2 vMat; varying float vTipus; varying vec3 vP, vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = mat.xy; vTipus = tipus * 255.; vP = position; vNo = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float frenada; varying vec2 vMat; varying float vTipus; varying vec3 vP, vNo;' + DECOR + (extra.userData?.decor || ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat mRo = vMat.x, mMe = vMat.y; vec3 mGl = vec3(0.); decor(int(vTipus + .5), vP, normalize(vNo), diffuseColor.rgb, mRo, mMe, mGl);' + (extra.userData?.decor ? 'decor2(int(vTipus + .5), vP, normalize(vNo), diffuseColor.rgb, mRo, mMe, mGl);' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mRo, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mMe;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mGl * frenada;');
  };
  m.customProgramCacheKey = () => 'real' + (extra.userData?.decor || '').length;
  return m;
}
export async function load(url) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, out = {};
  const K = H.k; delete H.k;
  for (const [k, h] of Object.entries(H)) {
    const g = new THREE.BufferGeometry(), P = new Int16Array(b, o + h.p, h.n * 3), C = new Uint8Array(b, o + h.c, h.n * 4), q = new Float32Array(P.length), T = new Uint8Array(h.n), c = new Float32Array(h.n * 3), col = new THREE.Color();
    for (let i = 0; i < P.length; i++) q[i] = P[i] / K;
    for (let i = 0; i < h.n; i++) { col.setRGB(C[i * 4] / 255, C[i * 4 + 1] / 255, C[i * 4 + 2] / 255, THREE.SRGBColorSpace); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; T[i] = C[i * 4 + 3]; }
    g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o + h.nn, h.n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(b, o + h.m, h.n * 4), 4, true)); g.setAttribute('tipus', new THREE.BufferAttribute(T, 1, true));
    g.setIndex(new THREE.BufferAttribute(h.w === 4 ? new Uint32Array(b, o + h.ix, h.i) : new Uint16Array(b, o + h.ix, h.i), 1)); out[k] = g;
  }
  return out;
}
// mateixos grups que la moto de blocs, perquè el joc la mogui igual
export function assemble(moto, pilot, mat, matP = mat) {
  const G = () => new THREE.Group(), root = G(), pitch = G(), rear = G(), front = G(), steer = G(), chassis = G(), rider = G(), head = G();
  const M = (g, m) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; return k; };
  root.add(pitch); pitch.add(rear, steer, chassis, rider); rear.position.set(0, .33, 0); steer.position.set(0, 0, -1.2); front.position.set(0, .365, -.3); steer.add(front);
  const tail = M(moto.tail, mat), sm = M(moto.steer, mat); sm.position.z = 1.2;
  chassis.add(M(moto.chassis, mat), M(moto.lamp, mat), tail); steer.add(sm); front.add(M(moto.front, mat)); rear.add(M(moto.rear, mat));
  const gs = new THREE.PlaneGeometry(1, 1, 14, 10), p = gs.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, y = 1.15 + t * .295, w = .165 - .075 * t ** .8 - (t > .9 ? (t - .9) * .25 : 0), x = p.getX(i) * 2 * w; p.setXYZ(i, x, y, -1.395 + x * x * 3.6 + Math.max(0, y - 1.14) * .40); }
  gs.computeVertexNormals(); const vid = new THREE.Mesh(gs, new THREE.MeshStandardMaterial({ color: 0xcfdbe0, roughness: .06, metalness: .1, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false })); chassis.add(vid);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 180; const g = cv.getContext('2d'); g.fillStyle = '#f1f1ee'; g.fillRect(0, 0, 256, 180); g.fillStyle = '#123a94'; g.fillRect(0, 0, 34, 180); g.fillStyle = '#ffd84a'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('CAT', 17, 160, 30); g.fillStyle = '#121212'; g.font = 'bold 78px Arial'; g.fillText('TRAIL', 145, 80, 200); g.fillText('RIDER', 145, 160, 200);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const pl = new THREE.Mesh(new THREE.PlaneGeometry(.228, .158), new THREE.MeshStandardMaterial({ map: tx, roughness: .4, metalness: 0 })); pl.position.set(0, .6575, .4505); pl.rotation.x = -.446; pl.receiveShadow = true; chassis.add(pl);
  if (pilot) { rider.add(M(pilot.rider, matP), head); head.position.set(0, 1.56, -.46); const h = M(pilot.head, matP); head.add(h); }
  return { root, pitch, rear, front, steer, chassis, rider, head, tail };
}
// casc negre amb flames vermelles i taronges i roba tècnica, dibuixats per posició perquè es vegin nítids
export const casc = `
void decor2(int kind, vec3 p, vec3 n, inout vec3 c, inout float ro, inout float me, inout vec3 glow){
  float a = abs(p.x), s = p.z, y = p.y; vec3 R = vec3(.50, .008, .016), O = vec3(1., .11, .012), W = vec3(.62), K = vec3(.008, .009, .011), RED = vec3(.40, .010, .015);
  if (kind == 4) {
    float back = up(-.01 - (y - .06) * .2, s);
    // banda vermella ampla de l'orella al clatell
    float b1 = sg(-.034, .034, y - (.112 - (s - .02) * .42)) * up(-.005, s); c = mix(c, R, b1);
    // flama de baix, de vermell a taronja
    float b2 = sg(.006, .074 - max(s - .06, 0.) * .5, y) * sg(-.035 + (y - .01) * .25, .100 + (y - .01) * .35, s); c = mix(c, mix(R, O, smoothstep(-.02, .085, s)), b2);
    // taronja del darrere
    float b3 = up(.132 - (s - .08) * .15, y) * (1. - up(.196 - (.168 - s) * .62, y)) * up(.072, s); c = mix(c, mix(O, vec3(1., .22, .07), smoothstep(.08, .16, s)), b3);
    // plata de sota el clatell
    float b4 = sg(-.004, .052, y) * up(.098 + (y - .02) * .5, s); c = mix(c, W, b4 * step(.022, abs(a - .055)));
    // taronja de dalt, a banda i banda de la cresta
    float b5 = up(.012, s) * sg(.022, .072 - (s - .02) * .18, a) * up(.20, y); c = mix(c, O, b5);
    c = mix(c, K, sg(.0, .004, abs(a - .022)) * 0.);
    ro = .15;
  }
  else if (kind == 8) { c = mix(mix(vec3(1., .72, .02), vec3(1., .22, .005), smoothstep(.0, .055, a)), vec3(.9, .02, .03), smoothstep(.05, .10, a)); }
  else if (kind == 9) { c = mix(c, R * 1.4, sg(.0, .006, abs(y - .214 + (s - .02) * .18) ) * 0.); c = mix(c, vec3(.75, .03, .03), up(.066, s)); c = mix(c, W, step(length(vec2(s + .005, y - .182)), .0075) * step(.125, a)); }
  else if (kind == 13) { float q = max(abs(s - .012) - .030, abs(y - .130) - .014); c = mix(c, W, sg(-.0045, .0, q)); c = mix(c, W, step(q, -.009) * step(.5, fract(s * 90.))); }
  else if (kind >= 10 && kind <= 12) {
    vec2 u = abs(n.x) > .6 ? p.zy : p.xy; float f = ns(u * 520.), g = ns(u * 60.);
    if (kind == 10) {
      vec2 sh = vec2(.192, 1.435), el = vec2(.395, 1.205); float t = dot(vec2(a, y) - sh, el - sh) / dot(el - sh, el - sh), arm = up(.232 + (y - 1.3) * .12, a), fw = up(-.03, -(s + .66)); 
      c = RED; float dk = 0.;
      dk = max(dk, (1. - arm) * up(.118 + (1.42 - y) * .13, a) * (1. - up(1.40, y))); dk = max(dk, (1. - arm) * (1. - up(1.10, y)));
      dk = max(dk, arm * sg(.74, 1.25, t) * step(-.70, s)); dk = max(dk, up(.80, -s)); dk = max(dk, up(1.502, y));
      dk = max(dk, up(1.462 + (a - .2) * .0, y) * sg(.150, .30, a) * (1. - arm * .0));
      c = mix(c, K * 1.6, dk); float rf = arm * sg(.44, .50, t) * step(-.68, s); c = mix(c, vec3(.75), rf); ro = mix(.70, .34, rf);
      float zip = step(s, -.36) * (1. - up(.007, a)); c = mix(c, vec3(.02), zip);
      // costures
      float st = max(sg(.0, .0022, abs(a - .118 - (1.42 - y) * .13)) * (1. - arm), sg(.0, .0022, abs(y - 1.36)) * (1. - arm)); c *= 1. - .5 * st;
    } else if (kind == 11) {
      c = vec3(.020, .022, .026); float side = sg(.0, .006, abs(s + .56 + (y - .7) * .35)) * up(.255, a) * 0.; float seat = step(a, .20) * up(.90, y) * up(-.45, s); c = mix(c, K, seat);
      float th = up(.0, y - .94 + (s + .6) * .15) * up(.10, a); c = mix(c, vec3(.032, .035, .040), th); float pi = sg(.0, .0035, abs(y - .94 + (s + .6) * .15)) * up(.10, a); c = mix(c, RED, pi);
    } else {
      float bz = -.285 - (y - 1.) * .36 + .05 * smoothstep(1.2, 1.5, y) + .125, d = s - bz; c = vec3(.013, .013, .016); vec3 P = vec3(.115, .036, .27);
      float bk = up(.10, d); c = mix(c, P, sg(.066, .080, a) * bk * up(1.06, y)); c = mix(c, P, sg(1.292, 1.300, y) * step(.07, d)); c = mix(c, vec3(.028, .028, .036), up(.135, a) * (1. - bk));
      c = mix(c, W * .8, sg(1.390, 1.399, y) * step(a, .05) * bk); c = mix(c, vec3(.3), sg(1.252, 1.256, y) * step(a, .092) * bk); c = mix(c, P * 1.3, up(1.488, y) * (1. - up(1.505, y)));
      if (y > 1.33 && y < 1.375 && a < .06 && d > .1) c = mix(c, vec3(.20, .06, .46), sg(-.030, .030, p.x) * sg(1.338, 1.366, y)); ro = .84;
    }
    c *= .80 + .32 * f; c *= .86 + .28 * g; ro = clamp(ro + (f - .5) * .1, .2, 1.);
  }
}`;
