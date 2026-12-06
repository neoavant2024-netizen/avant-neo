// トップページの 3D の舞台
// 画面の奥に固定した 1 枚の描画面に、区画ごとの場面（A・G・H・C）を描く。
// 場面が変わる境目では「データが崩れて消え、次の場面が組み上がる」ように、ノイズの模様で切り替える。
// 1 フレームに描く場面は常に 1 つだけ（重くしないため）。上に重ねる薄い膜で、暗さ・切り替え・粒子感を付ける。
import * as THREE from "three";
import { makeEnv } from "./common.js";
import { createNeural } from "./cand_a.js";
import { createChip } from "./cand_c.js";
import { createAttention } from "./cand_g.js";
import { createVision } from "./cand_h.js";

const BG = [4 / 255, 5 / 255, 11 / 255];

const DEFS = {
  a: { make: createNeural, name: "ニューラル・コア", spin: 0.1 },
  g: { make: createAttention, name: "アテンション", spin: 0.05 },
  h: { make: createVision, name: "AIの視覚", spin: 0.035 },
  c: { make: createChip, name: "AIチップ", spin: 0.14 },
};

// Web Worker でもページ本体でも使える「次のコマ」まで待つ処理
const nextFrame = () =>
  new Promise((r) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(() => r()) : setTimeout(r, 16)));

function addLights(scene) {
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(2, 4, 6);
  const rimC = new THREE.DirectionalLight(0x22d3ee, 2.6);
  rimC.position.set(-6, 2, -3);
  const rimV = new THREE.DirectionalLight(0x8b5cf6, 2.6);
  rimV.position.set(6, -1, -3);
  scene.add(key, rimC, rimV);
}

// 上に重ねる膜：切り替えのノイズ、文字を読みやすくする暗さ、周辺の減光、細かい粒子感
function makeOverlay() {
  const uniforms = {
    uCover: { value: 0 },
    uDim: { value: 1 },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uBg: { value: new THREE.Vector3(...BG) },
    uCyan: { value: new THREE.Vector3(0.13, 0.83, 0.93) },
    uViolet: { value: new THREE.Vector3(0.55, 0.36, 0.96) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uCover;
      uniform float uDim;
      uniform float uTime;
      uniform vec2 uRes;
      uniform vec3 uBg;
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec2 asp = vec2(uRes.x / uRes.y, 1.0);
        vec2 p = vUv * asp;
        // なめらかな模様＋四角いブロック（デジタルの崩れ方）
        float n = vnoise(p * 2.6) * 0.5 + vnoise(p * 6.5) * 0.25 + hash(floor(p * 34.0)) * 0.25;
        float w = 0.07;
        float th = uCover * (1.0 + 2.0 * w) - w;
        float m = 1.0 - smoothstep(th - w, th + w, n); // 1 = 覆われている
        float edge = smoothstep(0.0, 0.5, m) * smoothstep(1.0, 0.5, m);
        // 周辺を少し暗く
        float v = smoothstep(1.3, 0.3, length((vUv - 0.5) * asp));
        float vis = (1.0 - m) * uDim * mix(0.55, 1.0, v);
        float A = 1.0 - vis;
        vec3 col = uBg * A + mix(uCyan, uViolet, vUv.y) * edge * 1.4;
        // 細かい粒子感（フィルムのような質感）
        col += hash(vUv * uRes + fract(uTime * 7.0) * 91.0) * 0.022;
        gl_FragColor = vec4(col, A);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, uniforms };
}

// opts = { width, height, dpr, small }：画面の大きさ・画素の細かさ・スマホの幅か（Web Worker では画面を見られないため、ページから受け取る）
/**
 * @param {HTMLCanvasElement | OffscreenCanvas} canvas
 * @param {{ width: number, height: number, dpr: number, small: boolean }} opts
 * @param {(p: number, msg: string) => void} [onProgress]
 */
export async function createStage(canvas, opts, onProgress = () => {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const small = opts.small;
  renderer.setPixelRatio(Math.min(opts.dpr, small ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(new THREE.Color().setRGB(...BG, THREE.SRGBColorSpace), 1);
  renderer.autoClear = false;
  renderer.info.autoReset = false; // 1 フレームの合計（場面＋膜）を数える

  const env = makeEnv(renderer);
  const overlay = makeOverlay();
  const orthoCam = new THREE.Camera();
  const ids = Object.keys(DEFS);
  const total = ids.length * 2;
  let done = 0;
  const stages = {};
  const idle = { ray: new THREE.Ray(new THREE.Vector3(0, 0, 99), new THREE.Vector3(0, 0, 1)), active: false, strength: 0 };

  // 1 つずつ作る（作る合間に画面を更新して、読み込み中の表示を止めない）
  for (const id of ids) {
    await nextFrame();
    const def = DEFS[id];
    const scene = new THREE.Scene();
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    addLights(scene);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const cand = def.make({ renderer, scene, camera });
    const view = cand.view ?? {};
    scene.add(cand.root);
    stages[id] = {
      id,
      name: def.name,
      spin: def.spin,
      scene,
      camera,
      cand,
      base: new THREE.Vector3().fromArray(view.pos ?? [0, 0.35, 6.4]),
      target: new THREE.Vector3().fromArray(view.target ?? [0, 0, 0]),
      t: 0,
    };
    onProgress(++done / total, `${def.name} を組み立てています`);
  }
  // シェーダーの準備を先に済ませ、一度描いておく（スクロールの途中で固まらないように）
  for (const id of ids) {
    const s = stages[id];
    s.cand.update(0, 0.016, 0, idle);
    if (renderer.compileAsync) await renderer.compileAsync(s.scene, s.camera);
    renderer.clear();
    renderer.render(s.scene, s.camera);
    await nextFrame();
    onProgress(++done / total, `${s.name} の光の計算を準備しています`);
  }

  let W = 1, H = 1;
  const resize = (w = opts.width, h = opts.height) => {
    W = Math.max(1, w);
    H = Math.max(1, h);
    renderer.setSize(W, H, false);
    overlay.uniforms.uRes.value.set(W * renderer.getPixelRatio(), H * renderer.getPixelRatio());
    for (const s of Object.values(stages)) {
      s.camera.aspect = W / H;
      s.camera.updateProjectionMatrix();
    }
  };
  resize();

  const worldRay = new THREE.Raycaster();
  const inv = new THREE.Matrix4();
  const off = new THREE.Vector3();
  const sph = new THREE.Spherical();
  const local = { ray: new THREE.Ray(), active: false, strength: 0 };
  let fps = 60;

  // 1 フレーム描く
  // view = { id, x, y, open, dim, zoom }：いま見せる場面と、その置き方（x は右へ、y は下へずらす割合）
  // cover = 0..1：切り替えのノイズでどれだけ覆うか
  // pointer = { ndc: Vector2, strength, active }
  function render(time, dt, view, cover, pointer) {
    fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
    const s = stages[view.id];
    s.t += dt;
    // カメラ：場面の基本の位置から、マウスで少しだけ回り込む
    off.copy(s.base).sub(s.target);
    sph.setFromVector3(off);
    sph.theta += pointer.ndc.x * 0.14 * pointer.strength;
    sph.phi = THREE.MathUtils.clamp(sph.phi - pointer.ndc.y * 0.07 * pointer.strength, 0.2, Math.PI - 0.2);
    sph.radius *= view.zoom;
    s.camera.position.copy(s.target).add(off.setFromSpherical(sph));
    s.camera.lookAt(s.target);
    // 横にずらして置く（文章と重ならないように）
    s.camera.setViewOffset(W, H, -view.x * W, -(view.y ?? 0) * H, W, H);
    s.camera.updateMatrixWorld();
    s.cand.root.rotation.y += dt * s.spin;
    s.cand.root.updateMatrixWorld();
    // マウスの光線を、場面の中の座標に直して渡す
    worldRay.setFromCamera(pointer.ndc, s.camera);
    inv.copy(s.cand.root.matrixWorld).invert();
    local.ray.copy(worldRay.ray).applyMatrix4(inv);
    local.active = pointer.active;
    local.strength = pointer.strength;
    s.cand.update(s.t, dt, view.open, local);

    s.lastOpen = view.open;
    overlay.uniforms.uCover.value = cover;
    overlay.uniforms.uDim.value = view.dim;
    overlay.uniforms.uTime.value = time;
    renderer.info.reset();
    renderer.clear();
    renderer.render(s.scene, s.camera);
    renderer.render(overlay.scene, orthoCam);
  }

  // 「このサイトの仕組み」の表示用
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  function stats(id) {
    const i = renderer.info;
    return {
      gpu: String(gpu).replace(/^ANGLE \((.*)\)$/, "$1").replace(/ Direct3D.*$/, ""),
      api: renderer.capabilities.isWebGL2 ? "WebGL 2" : "WebGL",
      fps: Math.round(fps),
      calls: i.render.calls,
      triangles: i.render.triangles,
      points: i.render.points,
      lines: i.render.lines,
      programs: i.programs?.length ?? 0,
      dpr: renderer.getPixelRatio(),
      hud: hudText(id),
      name: stages[id].name,
    };
  }

  // 右下に出す、いま描いている場面の説明
  function hudText(id) {
    const s = stages[id];
    if (s.cand.hud) return s.cand.hud(s.lastOpen ?? 0);
    return id === "a" ? "ノード 730 個・信号が線を走る" : "回路を光が走る";
  }

  return { render, resize, stats, hudText, stages };
}
