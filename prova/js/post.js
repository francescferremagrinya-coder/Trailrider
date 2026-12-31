import * as THREE from '../vendor/three.min.js';

// Postprocés: resplendor, raigs de sol, contrast i vinyetatge
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BRIGHT = `varying vec2 v; uniform sampler2D t; uniform float cut;
void main(){ vec3 c = min(texture2D(t, v).rgb, vec3(4.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(cut, cut + 0.35, l), 1.0); }`;
const BLUR = `varying vec2 v; uniform sampler2D t; uniform vec2 d;
void main(){ vec3 c = texture2D(t, v).rgb * 0.227; 
  c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316;
  c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`;
const RAYS = `varying vec2 v; uniform sampler2D t; uniform vec2 sun; uniform float k;
void main(){ vec2 s = (sun - v) / 28.0, p = v; vec3 c = vec3(0.0); float w = 1.0;
  for (int i = 0; i < 28; i++) { c += texture2D(t, clamp(p, 0.0, 1.0)).rgb * w; w *= 0.945; p += s; }
  gl_FragColor = vec4(c / 14.5 * k, 1.0); }`;
const FINAL = `varying vec2 v; uniform sampler2D t, b1, b2, rays; uniform float bloom, vig, aber, film;
vec3 aces(vec3 c){ c *= .92; c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main(){ vec2 q = v - 0.5; float r = dot(q, q);
  vec3 c = vec3(texture2D(t, v + q * r * aber).r, texture2D(t, v).g, texture2D(t, v - q * r * aber).b);
  c += (texture2D(b1, v).rgb * 0.5 + texture2D(b2, v).rgb * 0.7) * bloom + texture2D(rays, v).rgb;
  if (film > .5) { c = enc(aces(c)); c = mix(c, c * c * (3. - 2. * c), .10); float g = dot(c, vec3(.3, .59, .11)); c = mix(vec3(g), c, 1.08); c += vec3(.012, .004, -.012) * (g - .35); c *= 1. - smoothstep(.14, .62, r) * vig * .8; gl_FragColor = vec4(c, 1.); return; }
  c = c / (1.0 + max(c - 0.8, 0.0) * 0.6);
  c = enc(clamp(c, 0.0, 1.0));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.32);
  float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 1.1);
  c *= 1.0 - smoothstep(0.16, 0.62, r) * vig;
  gl_FragColor = vec4(c, 1.0); }`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.ok = !!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
    const rt = (o) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = rt({ samples: 4, depthBuffer: true });
    this.a = rt(); this.a2 = rt(); this.b = rt(); this.b2 = rt(); this.ray = rt();
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mat = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])) });
    this.bright = mat(BRIGHT, { t: null, cut: 0.72 });
    this.blur = mat(BLUR, { t: null, d: new THREE.Vector2() });
    this.rays = mat(RAYS, { t: null, sun: new THREE.Vector2(), k: 0 });
    this.final = mat(FINAL, { t: this.main.texture, b1: this.a.texture, b2: this.b.texture, rays: this.ray.texture, bloom: 0.5, vig: 0.42, aber: 0, film: 0 });
    this.size = new THREE.Vector2(); this.v = new THREE.Vector3();
  }
  resize() {
    this.r.getDrawingBufferSize(this.size);
    const { x, y } = this.size, s = (t, d) => t.setSize(Math.max(2, Math.ceil(x / d)), Math.max(2, Math.ceil(y / d)));
    s(this.main, 1); s(this.a, 4); s(this.a2, 4); s(this.b, 12); s(this.b2, 12); s(this.ray, 4);
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  soften(from, mid, to, spread) {
    const u = this.blur.uniforms;
    u.t.value = from.texture; u.d.value.set(spread / to.width, 0); this.pass(this.blur, mid);
    u.t.value = mid.texture; u.d.value.set(0, spread / to.height); this.pass(this.blur, to);
  }
  render(scene, camera, sunDir, rayPower, speed) {
    this.r.setRenderTarget(this.main); this.r.render(scene, camera);
    this.bright.uniforms.t.value = this.main.texture; this.pass(this.bright, this.a);
    const p = this.v.copy(sunDir).multiplyScalar(1000).add(camera.position).project(camera), front = p.z < 1 ? 1 : 0;
    const off = Math.max(Math.abs(p.x), Math.abs(p.y));
    this.rays.uniforms.t.value = this.a.texture; this.rays.uniforms.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
    this.rays.uniforms.k.value = front * rayPower * Math.max(0, Math.min(1, 2 - off));
    this.pass(this.rays, this.ray);
    this.soften(this.a, this.b2, this.b, 1.6); this.soften(this.a, this.a2, this.a, 1);
    this.final.uniforms.aber.value = speed;
    this.pass(this.final, null);
  }
}
