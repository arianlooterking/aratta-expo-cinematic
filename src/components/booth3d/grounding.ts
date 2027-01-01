// What ties the hall together on the high tier, between the render and the bloom: soft contact
// darkening where surfaces meet (ambient occlusion) and the reflection of the lit hall in the
// sealed concrete and the lacquered oak. Both are read from the frame's own depth, at half
// resolution, so they cost a few full-screen passes and no second drawing of the scene.
//
// Every division and root is guarded: an invalid pixel here would still be stopped by the guard
// pass behind it, but it would leave a black dot.

import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/examples/jsm/postprocessing/Pass.js";

/** Floor areas (x0, z0, x1, z1) that reflect nothing: the aisle carpets, then the inlay in the oak floor. */
export type Rect = readonly [number, number, number, number];

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

/** Position from depth, and a noise that the blur removes. */
const COMMON = /* glsl */ `
  uniform sampler2D tDepth;
  uniform mat4 uProjection;
  uniform mat4 uProjectionInverse;
  uniform vec2 uTexel;
  varying vec2 vUv;

  vec3 viewAt(vec2 uv) {
    float d = texture2D(tDepth, uv).x;
    vec4 p = uProjectionInverse * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0);
    return p.xyz / (abs(p.w) < 1e-6 ? 1e-6 : p.w);
  }
  float grain(vec2 px) {
    return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
  }`;

const OCCLUSION = /* glsl */ `
  ${COMMON}
  uniform float uRadius;
  #define TAPS 12
  void main() {
    float depth = texture2D(tDepth, vUv).x;
    vec3 p = viewAt(vUv);
    float far = -p.z;
    if (depth >= 0.99999 || far > 60.0) {
      gl_FragColor = vec4(1.0);
      return;
    }
    // The normal from the nearer neighbour on each axis, so edges stay clean.
    vec3 r = viewAt(vUv + vec2(uTexel.x, 0.0)) - p;
    vec3 l = p - viewAt(vUv - vec2(uTexel.x, 0.0));
    vec3 t = viewAt(vUv + vec2(0.0, uTexel.y)) - p;
    vec3 b = p - viewAt(vUv - vec2(0.0, uTexel.y));
    vec3 dx = abs(r.z) < abs(l.z) ? r : l;
    vec3 dy = abs(t.z) < abs(b.z) ? t : b;
    vec3 n = cross(dx, dy);
    n /= max(length(n), 1e-9);
    // The radius in the picture, from its size in the hall.
    float reach = clamp(uRadius * uProjection[1][1] * 0.5 / max(far, 0.1), uTexel.y * 3.0, 0.16);
    float aspect = uTexel.x / uTexel.y;
    float turn = grain(gl_FragCoord.xy) * 6.2831853;
    float start = grain(gl_FragCoord.yx + 17.0);
    float sum = 0.0;
    for (int i = 0; i < TAPS; i += 1) {
      float k = (float(i) + start) / float(TAPS);
      float a = turn + float(i) * 2.3999632;
      vec2 at = vUv + vec2(cos(a) * aspect, sin(a)) * reach * (0.03 + 0.97 * k * k);
      vec3 v = viewAt(clamp(at, vec2(0.0), vec2(1.0))) - p;
      float vv = dot(v, v);
      float vn = dot(v, n) - 0.0022 * far;
      float fade = max(1.0 - vv / (uRadius * uRadius), 0.0);
      sum += fade * max(vn, 0.0) / (sqrt(max(vv, 1e-8)) + 0.01);
    }
    float ao = 1.0 - clamp(sum * 3.4 / float(TAPS), 0.0, 1.0);
    ao = mix(ao, 1.0, smoothstep(34.0, 60.0, far));
    gl_FragColor = vec4(ao, ao, ao, 1.0);
  }`;

const REFLECTION = /* glsl */ `
  ${COMMON}
  uniform sampler2D tDiffuse;
  uniform mat4 uCameraWorld;
  uniform mat4 uView;
  uniform vec3 uEye;
  uniform vec4 uMatt[MATT];
  uniform vec4 uInlay;
  uniform float uDeckY;
  uniform vec4 uPlot;
  #define STEPS 26

  float inside(vec2 q, vec4 r) {
    vec2 a = step(r.xy, q) * step(q, r.zw);
    return a.x * a.y;
  }
  void main() {
    gl_FragColor = vec4(0.0);
    float depth = texture2D(tDepth, vUv).x;
    if (depth >= 0.99999) return;
    vec3 pv = viewAt(vUv);
    if (-pv.z > 45.0) return;
    vec3 p = (uCameraWorld * vec4(pv, 1.0)).xyz;
    // Which floor is this: sealed concrete at 0, or the oak on its platform?
    float slack = 0.004 - pv.z * 0.0006;
    float concrete = 1.0 - smoothstep(slack, slack * 2.0, abs(p.y));
    for (int i = 0; i < MATT; i += 1) concrete *= 1.0 - inside(p.xz, uMatt[i]);
    float oak = (1.0 - smoothstep(0.006 + slack, 0.012 + slack * 2.0, abs(p.y - uDeckY))) * inside(p.xz, uPlot) * (1.0 - inside(p.xz, uInlay));
    float gloss = max(concrete, oak * 0.8);
    if (gloss < 0.01) return;

    vec3 eye = p - uEye;
    float away = max(length(eye), 0.001);
    eye /= away;
    vec3 dir = vec3(eye.x, abs(eye.y), eye.z);
    float facing = clamp(1.0 - abs(eye.y), 0.0, 1.0);
    float f2 = facing * facing;
    float fresnel = 0.05 + 0.95 * f2 * f2 * facing;

    float jitter = grain(gl_FragCoord.xy);
    float t = 0.05;
    float before = 0.0;
    float hit = 0.0;
    vec2 at = vUv;
    for (int i = 0; i < STEPS; i += 1) {
      before = t;
      t += (0.05 + t * 0.21) * (0.75 + 0.5 * jitter);
      vec3 q = (uView * vec4(p + dir * t, 1.0)).xyz;
      if (q.z > -0.1) break;
      vec4 s = uProjection * vec4(q, 1.0);
      vec2 uv = s.xy / max(s.w, 1e-4) * 0.5 + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
      float behind = viewAt(uv).z - q.z;
      if (behind > 0.0 && behind < 0.35 + t * 0.3) {
        // Halve the last step a few times to land on the surface.
        float lo = before;
        float hi = t;
        for (int k = 0; k < 5; k += 1) {
          float mid = (lo + hi) * 0.5;
          vec3 m = (uView * vec4(p + dir * mid, 1.0)).xyz;
          vec4 c = uProjection * vec4(m, 1.0);
          at = c.xy / max(c.w, 1e-4) * 0.5 + 0.5;
          if (viewAt(at).z - m.z > 0.0) hi = mid;
          else lo = mid;
        }
        t = hi;
        hit = 1.0;
        break;
      }
    }
    if (hit < 0.5) return;
    vec2 rim = smoothstep(vec2(0.0), vec2(0.1), at) * smoothstep(vec2(0.0), vec2(0.1), 1.0 - at);
    float keep = rim.x * rim.y * (1.0 - smoothstep(9.0, 20.0, t));
    // The further the reflected thing, the softer and weaker it is in a satin floor.
    float soft = 1.0 / (1.0 + t * 0.22);
    vec3 c = texture2D(tDiffuse, at).rgb;
    c = clamp(c, vec3(0.0), vec3(3.0));
    gl_FragColor = vec4(c * keep * soft * fresnel * gloss, clamp(t * 0.25, 0.0, 1.0));
  }`;

/** One direction of a blur that stops at edges in depth. */
const BLUR = /* glsl */ `
  uniform sampler2D tSource;
  uniform sampler2D tDepth;
  uniform mat4 uProjectionInverse;
  uniform vec2 uStep;
  varying vec2 vUv;
  float farAt(vec2 uv) {
    float d = texture2D(tDepth, uv).x;
    vec4 p = uProjectionInverse * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0);
    return -p.z / (abs(p.w) < 1e-6 ? 1e-6 : p.w);
  }
  void main() {
    float far = farAt(vUv);
    vec4 sum = texture2D(tSource, vUv);
    float total = 1.0;
    for (int i = -4; i <= 4; i += 1) {
      if (i == 0) continue;
      vec2 at = vUv + uStep * float(i);
      float near = abs(farAt(at) - far) / max(0.03 * far, 0.02);
      float w = (1.0 - abs(float(i)) * 0.17) * max(1.0 - near, 0.0);
      sum += texture2D(tSource, at) * w;
      total += w;
    }
    gl_FragColor = sum / total;
  }`;

const COMBINE = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tOcclusion;
  uniform sampler2D tReflection;
  uniform float uStrength;
  uniform float uMirror;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    float ao = clamp(texture2D(tOcclusion, vUv).r, 0.0, 1.0);
    // Lamps, screens and light boxes shine through: they are not lit by the hall.
    float light = max(c.r, max(c.g, c.b));
    ao = mix(1.0, ao, uStrength * (1.0 - smoothstep(0.75, 2.0, light)));
    // Darkening keeps a little of the surface's own colour, as bounced light does.
    vec3 tint = clamp(c.rgb / max(light, 0.02), vec3(0.0), vec3(1.0));
    vec3 shade = mix(vec3(ao), vec3(sqrt(max(ao, 0.0))), tint * 0.35);
    vec3 mirror = max(texture2D(tReflection, vUv).rgb, vec3(0.0));
    gl_FragColor = vec4(c.rgb * shade + mirror * uMirror * mix(0.55, 1.0, ao), 1.0);
  }`;

export class GroundingPass extends Pass {
  private camera: THREE.PerspectiveCamera;
  private quad = new FullScreenQuad();
  private occlusion: THREE.ShaderMaterial;
  private reflection: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private combine: THREE.ShaderMaterial;
  private a: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget;
  private c: THREE.WebGLRenderTarget;
  private half = new THREE.Vector2(1, 1);

  constructor(camera: THREE.PerspectiveCamera, floors: { matt: readonly Rect[]; plot: Rect; inlay: Rect; deckY: number }) {
    super();
    this.camera = camera;
    const make = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) =>
      new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
    const space = () => ({
      tDepth: { value: null },
      uProjection: { value: new THREE.Matrix4() },
      uProjectionInverse: { value: new THREE.Matrix4() },
      uTexel: { value: new THREE.Vector2() },
    });
    this.occlusion = make(OCCLUSION, { ...space(), uRadius: { value: 1.25 } });
    this.reflection = make(
      REFLECTION,
      {
        ...space(),
        tDiffuse: { value: null },
        uCameraWorld: { value: new THREE.Matrix4() },
        uView: { value: new THREE.Matrix4() },
        uEye: { value: new THREE.Vector3() },
        uMatt: { value: floors.matt.map((r) => new THREE.Vector4(...r)) },
        uPlot: { value: new THREE.Vector4(...floors.plot) },
        uInlay: { value: new THREE.Vector4(...floors.inlay) },
        uDeckY: { value: floors.deckY },
      },
      { MATT: floors.matt.length },
    );
    this.blur = make(BLUR, { tSource: { value: null }, tDepth: { value: null }, uProjectionInverse: { value: new THREE.Matrix4() }, uStep: { value: new THREE.Vector2() } });
    this.combine = make(COMBINE, { tDiffuse: { value: null }, tOcclusion: { value: null }, tReflection: { value: null }, uStrength: { value: 0.92 }, uMirror: { value: 1.4 } });
    const target = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.a = target();
    this.b = target();
    this.c = target();
  }

  setSize(width: number, height: number) {
    this.half.set(Math.max(1, Math.round(width / 2)), Math.max(1, Math.round(height / 2)));
    for (const t of [this.a, this.b, this.c]) t.setSize(this.half.x, this.half.y);
  }

  /** Two passes over `source`, back into `source`, through `b`. */
  private smooth(renderer: THREE.WebGLRenderer, source: THREE.WebGLRenderTarget, spread: number) {
    const u = this.blur.uniforms;
    this.quad.material = this.blur;
    u.tSource.value = source.texture;
    u.uStep.value.set(spread / this.half.x, 0);
    renderer.setRenderTarget(this.b);
    this.quad.render(renderer);
    u.tSource.value = this.b.texture;
    u.uStep.value.set(0, spread / this.half.y);
    renderer.setRenderTarget(source);
    this.quad.render(renderer);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const depth = readBuffer.depthTexture;
    const camera = this.camera;
    for (const material of [this.occlusion, this.reflection]) {
      material.uniforms.tDepth.value = depth;
      material.uniforms.uProjection.value.copy(camera.projectionMatrix);
      material.uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);
      material.uniforms.uTexel.value.set(1 / this.half.x, 1 / this.half.y);
    }
    this.blur.uniforms.tDepth.value = depth;
    this.blur.uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);

    this.quad.material = this.occlusion;
    renderer.setRenderTarget(this.a);
    this.quad.render(renderer);
    this.smooth(renderer, this.a, 1);

    const mirror = this.reflection.uniforms;
    mirror.tDiffuse.value = readBuffer.texture;
    mirror.uCameraWorld.value.copy(camera.matrixWorld);
    mirror.uView.value.copy(camera.matrixWorldInverse);
    mirror.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    this.quad.material = this.reflection;
    renderer.setRenderTarget(this.c);
    this.quad.render(renderer);
    this.smooth(renderer, this.c, 1);
    this.smooth(renderer, this.c, 2.4);

    const u = this.combine.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tOcclusion.value = this.a.texture;
    u.tReflection.value = this.c.texture;
    this.quad.material = this.combine;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  /** Debug: how strong the contact shadows and the reflections are. */
  level(shade: number, mirror: number) {
    this.combine.uniforms.uStrength.value = shade;
    this.combine.uniforms.uMirror.value = mirror;
  }

  dispose() {
    for (const t of [this.a, this.b, this.c]) t.dispose();
    for (const m of [this.occlusion, this.reflection, this.blur, this.combine]) m.dispose();
    this.quad.dispose();
  }
}
