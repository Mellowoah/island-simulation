// The diorama's stage (presentation only): the renderer, a camera looking down across the island from the south at
// a slow drift, the world's sun as the light that casts the shadows, sky light and haze by the sun's height, a dim
// blue moonlight at night, the sky reflected in the water, and the miniature look of a macro photograph of a model:
// sharp where the camera is focused and soft nearer and further (depth of field), warm at golden hour, colours a
// touch richer, edges a touch darker. Target: docs/art/diorama-target.jpg (Robert's reference, 28 Nov).
import * as THREE from './vendor/three.min.js';
import { skyLight } from './frame-render.js';

export function makeStage(canvas, size) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.05, 400),
    centre = new THREE.Vector3(size[0] / 2, 0, size[1] / 2);
  const sun = new THREE.DirectionalLight(0xffffff, 3),
    sky = new THREE.HemisphereLight(0xbfd6ff, 0x5a4a30, 0.9),
    moon = new THREE.DirectionalLight(0x8fa6d8, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 220 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.03;
  sun.target.position.copy(centre);
  moon.position.set(centre.x - 30, 60, centre.z - 20);
  moon.target.position.copy(centre);
  scene.add(sun, sun.target, sky, moon, moon.target);
  scene.fog = new THREE.Fog(0x9fb8d0, 80, 260);
  renderer.toneMapping = THREE.NoToneMapping;
  return {
    renderer,
    scene,
    camera,
    sun,
    sky,
    moon,
    centre,
    post: makePost(renderer),
    pmrem: new THREE.PMREMGenerator(renderer),
  };
}
const SKY = { day: [0.62, 0.74, 0.86], low: [0.93, 0.68, 0.46], dusk: [0.32, 0.33, 0.5], night: [0.04, 0.06, 0.12] };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
function skyColour(el) {
  if (el > 12) return SKY.day;
  if (el > 0) return mix(SKY.low, SKY.day, el / 12);
  if (el > -6) return mix(SKY.dusk, SKY.low, (el + 6) / 6);
  return mix(SKY.night, SKY.dusk, (el + 12) / 6);
}
// The light for the world's sun this moment (sun: x east, y south, z up, el degrees, from frame-render.js).
export function lightFor(st, sun) {
  const up = Math.max(0, sun.z),
    tint = skyLight(sun.el),
    night = Math.min(1, Math.max(0, -sun.el / 8));
  st.sun.position.set(st.centre.x + sun.x * 90, sun.z * 90, st.centre.z + sun.y * 90);
  st.sun.color.setRGB(...tint.map(v => Math.min(1, v)));
  st.sun.intensity = sun.el > 0 ? 1 + 2.4 * Math.sqrt(up) : 0;
  st.sky.intensity = 0.25 + 0.75 * Math.min(1, Math.max(0, (sun.el + 6) / 18));
  st.moon.intensity = 0.55 * night;
  const c = new THREE.Color().setRGB(...skyColour(sun.el));
  st.scene.background = c;
  st.scene.fog.color.copy(c);
  st.post.warm(sun.el > -2 && sun.el < 22 ? 1 - Math.abs(sun.el - 6) / 16 : 0);
  reflectSky(st, c, Math.round(sun.el));
  return night;
}
// A camera pose: where it stands and what it looks at, from a point (x, z km), how far, how steep, and its turn.
function pose(at, reach, tiltDeg, turn) {
  const tilt = (tiltDeg * Math.PI) / 180;
  return {
    eye: new THREE.Vector3(
      at.x + Math.sin(turn) * Math.cos(tilt) * reach,
      at.y + Math.sin(tilt) * reach,
      at.z + Math.cos(turn) * Math.cos(tilt) * reach,
    ),
    look: at.clone(),
  };
}
// The camera: across the whole island from the south, 50 degrees down, swinging gently over ten minutes; or, as
// the tour comes in (mix 0..1), behind one person and a little above, looking the way they face. follow:
// { at: [x, z, ground] km, facing: radians (0 = east, as the map's x and y) }. The turn follows the person's
// heading smoothly, so a change of direction swings the view round rather than cutting.
export function aim(st, t, aspect, follow = null, mix = 0) {
  const swing = 0.12 * Math.sin((t / 600000) * Math.PI * 2),
    fit = (st.centre.x * 1.05) / Math.tan(Math.atan(Math.tan((14 * Math.PI) / 180) * aspect)),
    wide = pose(new THREE.Vector3(st.centre.x, 0, st.centre.z + 1.5), fit, 50, swing);
  let { eye, look } = wide;
  if (follow && mix > 0) {
    const [x, z, g] = follow.at,
      want = Math.atan2(-Math.cos(follow.facing), -Math.sin(follow.facing));
    st.turn = st.turn == null ? want : st.turn + Math.atan2(Math.sin(want - st.turn), Math.cos(want - st.turn)) * 0.04;
    const ahead = new THREE.Vector3(x - Math.sin(st.turn) * 0.35, g + 0.1, z - Math.cos(st.turn) * 0.35),
      near = pose(ahead, 2.1, 30, st.turn),
      k = mix * mix * (3 - 2 * mix);
    eye = wide.eye
      .clone()
      .lerp(near.eye, k)
      .setY(wide.eye.y + (near.eye.y - wide.eye.y) * Math.pow(k, 0.6));
    look = wide.look.clone().lerp(near.look, k);
  }
  st.camera.aspect = aspect;
  st.camera.position.copy(eye);
  st.camera.lookAt(look);
  st.camera.updateProjectionMatrix();
  const focus = eye.distanceTo(look);
  st.post.focusAt(focus, st.camera);
  Object.assign(st.scene.fog, { near: focus * 1.6, far: focus * 14 });
}
// The sky's colour mirrored in the water (an environment made from a sky of that colour, remade when the sun moves
// a degree): brighter overhead, the haze colour at the horizon.
function reflectSky(st, haze, key) {
  if (st.envKey === key) return;
  st.envKey = key;
  const sky = new THREE.Scene(),
    top = haze.clone().lerp(new THREE.Color(0x3a6ea8), 0.45);
  sky.background = haze;
  sky.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3),
      new THREE.MeshBasicMaterial({ color: top, side: THREE.BackSide }),
    ),
  );
  st.scene.environment?.dispose();
  st.scene.environment = st.pmrem.fromScene(sky, 0.04).texture;
  st.scene.environmentIntensity = 0.55;
}
const POST_SHADER = `
#include <packing>
uniform sampler2D tex, depth; uniform vec2 px; uniform float near, far, focus, strength, warmth; varying vec2 vUv;
float dist(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(depth, uv).x, near, far); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  float z = dist(vUv), r = clamp(abs(z - focus) / z * strength, 0.0, 16.0);
  vec3 c = vec3(0.0); float n = 0.0;
  for (int i = 0; i < 32; i++) {
    float a = float(i) * 2.39996, k = sqrt((float(i) + 0.5) / 32.0) * r;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * k * px;
    float rz = clamp(abs(dist(uv) - focus) / dist(uv) * strength, 0.0, 16.0), wt = rz >= k * 0.7 || rz >= r ? 1.0 : 0.15;
    c += texture2D(tex, uv).rgb * wt; n += wt;
  }
  c = aces(c / n * 1.12);
  c *= mix(vec3(1.0), vec3(1.1, 0.97, 0.82), warmth);
  c = pow(c, vec3(1.0 / 2.2)) * 0.97 + 0.02;
  c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.12);
  c *= mix(0.74, 1.0, smoothstep(1.0, 0.35, length((vUv - 0.5) * vec2(1.0, 0.85))));
  gl_FragColor = vec4(c, 1.0);
}`;
// Draw the scene to a picture with its depth, then to the screen through the miniature look.
function makePost(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthTexture: new THREE.DepthTexture(1, 1),
    }),
    u = {
      tex: { value: target.texture },
      depth: { value: target.depthTexture },
      px: { value: new THREE.Vector2(1, 1) },
    };
  Object.assign(u, {
    near: { value: 0.05 },
    far: { value: 400 },
    focus: { value: 60 },
    strength: { value: 3 },
    warmth: { value: 0 },
  });
  const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: POST_SHADER,
      depthTest: false,
      depthWrite: false,
    }),
    quad = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return {
    resize(w, h) {
      target.setSize(w, h);
      u.px.value.set(1 / w, 1 / h);
    },
    // How soft things away from the focus get: blur radius, in pixels, for something twice as far as the focus.
    soften(pxAtDouble) {
      u.strength.value = pxAtDouble * 2;
    },
    focusAt(d, camera) {
      u.focus.value = d;
      u.near.value = camera.near;
      u.far.value = camera.far;
    },
    warm(k) {
      u.warmth.value = Math.max(0, Math.min(1, k));
    },
    render(scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(quad, cam);
    },
  };
}
