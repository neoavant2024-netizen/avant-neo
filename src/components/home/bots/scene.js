// 案内ロボットを描く、画面の手前の透明な描画面
// ページの上に重ねた全画面の描画面に、ロボットを何体か描く。ページの文章より手前、ヘッダーより奥。
// 座標は画面の画素（左上が 0,0、下へ y が増える）で受け取る。カメラは「奥行き 0 の面で 1 単位 = 1 画素」になる透視。
// ロボットが 1 体もいないときは、1 回だけ消して、あとは描かない。
import * as THREE from "three";
import { makeEnv } from "../three/common.js";
import { createRobot, createShadow, ROBOT_HEIGHT } from "./robot.js";

const FOV = 22;
const MAX = 1; // 案内役の 1 体だけ

/**
 * @param {HTMLCanvasElement | OffscreenCanvas} canvas
 * @param {{ width: number, height: number, dpr: number, small: boolean }} opts
 */
export async function createBots(canvas, opts) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(opts.dpr, opts.small ? 2 : 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const env = makeEnv(renderer);
  scene.environment = env;
  scene.environmentIntensity = 0.65;
  const key = new THREE.DirectionalLight(0xffffff, 0.8);
  key.position.set(200, 600, 900);
  const rimC = new THREE.DirectionalLight(0x22d3ee, 2.4);
  rimC.position.set(-800, 200, -300);
  const rimV = new THREE.DirectionalLight(0x8b5cf6, 2.4);
  rimV.position.set(800, -100, -300);
  scene.add(key, rimC, rimV);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000);
  let W = 1, H = 1, D = 1;
  function resize(w = opts.width, h = opts.height) {
    W = Math.max(1, w);
    H = Math.max(1, h);
    D = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, D);
    camera.near = D * 0.2;
    camera.far = D * 3;
    camera.updateProjectionMatrix();
  }
  resize();

  // ロボットの置き場（使うときに作る。最初の 1 体はシェーダーの準備のため先に作る）
  const pool = [];
  function get(i) {
    while (pool.length <= i) {
      const g = new THREE.Group();
      const robot = createRobot({ envMap: env });
      const shadow = createShadow();
      g.add(robot.root, shadow);
      g.visible = false;
      scene.add(g);
      pool.push({ g, robot, shadow });
    }
    return pool[i];
  }
  const first = get(0);
  first.g.visible = true;
  first.g.position.set(0, 0, 0);
  first.g.scale.setScalar(150 / ROBOT_HEIGHT);
  first.robot.update(0.016, 0, {});
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  renderer.clear();
  first.g.visible = false;

  let drawn = false;
  /**
   * 1 コマ描く
   * @param {number} t 経過秒
   * @param {number} dt 前のコマからの秒
   * @param {Array<null | { x: number, y: number, z?: number, h: number, dist?: number, walk?: number, stride?: number, wave?: number, present?: number, point?: number, jump?: number, look?: number, lookUp?: number, yaw?: number, presentSide?: number }>} list
   *   並び順はロボットの番号（同じ番号は同じロボット。空きは null）
   *   x, y は足もとの画面の位置（画素）、h は画面での背の高さ（画素）、z は手前（+）か奥（-）か
   *   jump は跳ねる合図の番号（変わるたびに 1 回跳ねる）
   */
  function render(t, dt, list) {
    if (!list.some(Boolean)) {
      if (drawn) renderer.clear();
      drawn = false;
      for (const p of pool) p.g.visible = false;
      return;
    }
    for (let i = 0; i < Math.max(pool.length, list.length) && i < MAX; i++) {
      const b = list[i];
      if (!b) {
        if (pool[i]) pool[i].g.visible = false;
        continue;
      }
      const p = get(i);
      const z = b.z ?? 0;
      const k = (D - z) / D; // 奥にあるものは、画面で同じ大きさ・同じ位置に見えるよう広げる
      p.g.visible = true;
      p.g.position.set((b.x - W / 2) * k, (H / 2 - b.y) * k, z);
      p.g.scale.setScalar((b.h / ROBOT_HEIGHT) * k);
      p.robot.update(dt, t, b);
    }
    renderer.clear();
    renderer.render(scene, camera);
    drawn = true;
  }

  return { render, resize };
}
