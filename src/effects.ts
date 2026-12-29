// What happens to the picture after the city is drawn: reflections in the puddles, motion blur, bloom
// and the colour grade. The scene goes to a high-range picture first, so lamps can be brighter than white.
import * as THREE from 'three';

/** 2: everything. 1: no reflections or motion blur, less fur. 0: the plain picture, least fur. */
export type Level = 0 | 1 | 2;
export const LEVEL_NAMES: Record<Level, string> = { 2: 'penuh', 1: 'ringan', 0: 'mati' };

const QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Halves a picture. The first time it also keeps only what is brighter than paper, and calms single hot pixels. */
const DOWN = `varying vec2 vUv; uniform sampler2D src; uniform vec2 px; uniform float first;
vec4 tap(vec2 o){ vec3 c = min(texture2D(src, vUv + o * px).rgb, vec3(24.)); float m = max(c.r, max(c.g, c.b)); if (first < .5) return vec4(c, 1.); return vec4(c * smoothstep(.95, 2.2, m), 1.) / (1. + m); }
void main(){ vec4 s = tap(vec2(-1., -1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.)) + tap(vec2(1., 1.)); gl_FragColor = vec4(s.rgb / s.a, 1.); }`;
/** Doubles a picture softly; added on top of the size above it. */
const UP = `varying vec2 vUv; uniform sampler2D src; uniform vec2 px;
void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(src, vUv + vec2(x, y) * px).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16., 1.); }`;
const LAST = `varying vec2 vUv; uniform sampler2D src, glow, depth; uniform mat4 proj, unproj, look, unlook, before; uniform vec3 focus; uniform float level, blur, dawn, bloom; uniform vec2 px;
vec3 seen(vec2 uv, float d){ vec4 p = unproj * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
/** Marches a mirrored ray over the picture. Roofs lie flat, so up is the only normal needed. Alpha of the scene is how dry a pixel is. */
vec4 mirror(vec3 p){
  vec3 up = normalize((look * vec4(0., 1., 0., 0.)).xyz), v = normalize(p), r = reflect(v, up); float t = .25, was = 0.; vec2 uv; bool hit = false;
  for (int i = 0; i < 22; i++) { vec3 q = p + up * .04 + r * t; vec4 c = proj * vec4(q, 1.); if (c.w <= .1) break; uv = c.xy / c.w * .5 + .5; if (uv.x < 0. || uv.x > 1. || uv.y > 1. || uv.y < 0.) break;
    float gap = seen(uv, textureLod(depth, uv, 0.).r).z - q.z; if (gap > 0.) { hit = gap < .5 + t * .3; break; } was = t; t *= 1.24; }
  if (!hit) return vec4(0.);
  for (int i = 0; i < 5; i++) { float m = (was + t) * .5; vec3 q = p + up * .04 + r * m; vec4 c = proj * vec4(q, 1.); vec2 w = c.xy / c.w * .5 + .5; if (seen(w, textureLod(depth, w, 0.).r).z > q.z) { t = m; uv = w; } else was = m; }
  vec2 e = smoothstep(vec2(0.), vec2(.09), uv) * smoothstep(vec2(0.), vec2(.09), 1. - uv);
  vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += min(textureLod(src, uv + vec2(x, y) * px * vec2(1.5, 3.), 0.).rgb, vec3(3.)); // water is never quite still: a soft reflection
  return vec4(c / 9., .85 * e.x * e.y * mix(.35, 1., pow(1. - max(0., dot(-v, up)), 2.)) * exp(-t * .035));
}
void main(){
  vec4 here = textureLod(src, vUv, 0.); vec3 c = here.rgb;
  if (level > 1.5) {
    float d = textureLod(depth, vUv, 0.).r; vec3 p = seen(vUv, d); vec4 at = unlook * vec4(p, 1.);
    if (blur > 0. && distance(at.xyz, focus + vec3(0., 1., 0.)) > 2.6) { // the cat keeps pace with the camera, so it stays sharp
      vec4 b = before * at; vec2 go = (vUv - (b.xy / b.w * .5 + .5)) * blur; float l = length(go); go *= min(1., .028 / max(l, 1e-5));
      if (l > .0008) { float n = 1., near = p.z; for (int i = 1; i < 8; i++) { vec2 u = vUv - go * (float(i) / 7. - .5); if (seen(u, textureLod(depth, u, 0.).r).z > near + 1.5 + abs(near) * .25) continue; c += textureLod(src, u, 0.).rgb; n++; } c /= n; }
    }
    float wet = 1. - clamp(here.a, 0., 1.); if (wet > .03 && d < 1.) { vec4 m = mirror(p); c = mix(c, m.rgb, m.a * wet); }
  }
  if (level > .5) c += texture2D(glow, vUv).rgb * bloom;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  if (level > .5) { // the grade: violet shadows, honey highlights, a little more contrast and colour, darker corners
    vec3 g = gl_FragColor.rgb; float y = dot(g, vec3(.2126, .7152, .0722)), hi = smoothstep(.04, .55, y);
    g = mix(vec3(y), g, 1.12); g *= mix(mix(vec3(.90, .94, 1.14), vec3(1.0, .95, 1.04), dawn), mix(vec3(1.06, 1.0, .92), vec3(1.08, 1.0, .9), dawn), hi);
    g = max(g, 0.); g = pow(g, vec3(1.06)) * 1.05; vec2 q = vUv - .5; g *= 1. - dot(q, q) * .42; gl_FragColor.rgb = g;
  }
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; // hides bands in the sky
}`;

/** Draws the world through the effects. */
export class Effects {
  /** How much is on; the player's F key and the slow-machine guard change it. */
  level: Level = 2;
  /** 0 at night, 1 at dawn. */
  dawn = 0;
  /** What the camera follows, which motion blur leaves sharp. */
  readonly focus = new THREE.Vector3();
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene: THREE.WebGLRenderTarget;
  private readonly glow: THREE.WebGLRenderTarget[];
  private readonly down: THREE.ShaderMaterial; private readonly up: THREE.ShaderMaterial; private readonly last: THREE.ShaderMaterial;
  private readonly page = new THREE.Scene(); private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private readonly quad: THREE.Mesh;
  private readonly size = new THREE.Vector2(); private readonly at = new THREE.Vector3(1e9, 0, 0); private readonly now = new THREE.Matrix4();

  constructor(gl: THREE.WebGLRenderer) {
    this.gl = gl; const high = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
    this.glow = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, high));
    const make = (fragmentShader: string, uniforms: Record<string, unknown>, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, ...more });
    this.down = make(DOWN, { src: null, px: new THREE.Vector2(), first: 0 }); this.up = make(UP, { src: null, px: new THREE.Vector2() }, { blending: THREE.AdditiveBlending, transparent: true });
    this.last = make(LAST, { src: this.scene.texture, glow: this.glow[0].texture, depth: this.scene.depthTexture, proj: new THREE.Matrix4(), unproj: new THREE.Matrix4(), look: new THREE.Matrix4(), unlook: new THREE.Matrix4(), before: new THREE.Matrix4(), focus: this.focus, level: 2, blur: 0, dawn: 0, bloom: 0.2, px: new THREE.Vector2() });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g, this.down); this.quad.frustumCulled = false; this.page.add(this.quad);
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.page, this.flat); }
  /** One frame. */
  render(world: THREE.Scene, eye: THREE.PerspectiveCamera): void {
    const { gl, scene, glow, last } = this, s = gl.getDrawingBufferSize(this.size), u = last.uniforms;
    if (scene.width !== s.x || scene.height !== s.y) { scene.setSize(s.x, s.y); glow.forEach((t, i) => t.setSize(Math.max(2, s.x >> (i + 1)), Math.max(2, s.y >> (i + 1)))); }
    gl.setRenderTarget(scene); gl.render(world, eye);
    if (this.level > 0) {
      const auto = gl.autoClear; let from: THREE.WebGLRenderTarget = scene;
      glow.forEach((t, i) => { this.down.uniforms.src.value = from.texture; this.down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, t); from = t; });
      gl.autoClear = false; for (let i = glow.length - 1; i > 0; i--) { this.up.uniforms.src.value = glow[i].texture; this.up.uniforms.px.value.set(1 / glow[i].width, 1 / glow[i].height); this.pass(this.up, glow[i - 1]); } gl.autoClear = auto;
    }
    this.now.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); const cut = this.at.distanceTo(eye.position) > 4; // a new shot, not a movement
    u.proj.value.copy(eye.projectionMatrix); u.unproj.value.copy(eye.projectionMatrixInverse); u.look.value.copy(eye.matrixWorldInverse); u.unlook.value.copy(eye.matrixWorld);
    u.level.value = this.level; u.px.value.set(1 / s.x, 1 / s.y); u.dawn.value = this.dawn; u.blur.value = cut ? 0 : 0.6; if (cut) u.before.value.copy(this.now);
    this.pass(last, null); u.before.value.copy(this.now); this.at.copy(eye.position);
  }
}
