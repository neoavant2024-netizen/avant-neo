// 案内ロボット（デザイン案 2「ガラスと光の人型」）の 3D 模型と動き
// ページ（DOM）に触らず three.js だけで作る（Web Worker でも試作ページでも同じように動く）。
// 体の比率は案 2 の画像を測って決めた。足の裏が y=0、頭のてっぺんが約 1.8、正面は +z。
// 関節ごとに入れ子の箱（Group）を作り、回す角度だけで歩く・手を振る・手で示す・指さす・跳ねるを表す。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { makeCanvas } from "../three/canvas.js";

export const ROBOT_HEIGHT = 1.8;
const STRIDE = 1.15; // 歩幅 2 歩ぶん（足が滑って見えないよう、進んだ距離から歩く速さを決める）

// ガラスの中を走る光の回路（シアン・バイオレット・少しの桃色）
function circuitTexture(size = 256) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const u = size / 16;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (let i = 0; i < 30; i++) {
    let x = Math.round(rnd() * 16) * u;
    let y = Math.round(rnd() * 16) * u;
    const r = rnd();
    const col = r < 0.62 ? "#5fe6ff" : r < 0.9 ? "#ad8cff" : "#ff86de";
    g.strokeStyle = col;
    g.fillStyle = col;
    g.lineWidth = rnd() < 0.3 ? 4.6 : 3.0; // 小さく表示しても消えない太さ
    g.beginPath();
    g.arc(x, y, 3.4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(x, y);
    const steps = 2 + Math.floor(rnd() * 3);
    for (let k = 0; k < steps; k++) {
      const len = (1 + Math.floor(rnd() * 3)) * u;
      if (rnd() < 0.3) {
        x += (rnd() < 0.5 ? -1 : 1) * len * 0.7;
        y += len * 0.7;
      } else if (rnd() < 0.5) y += len;
      else x += (rnd() < 0.5 ? -1 : 1) * len;
      g.lineTo(x, y);
    }
    g.stroke();
    g.beginPath();
    g.arc(x, y, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// すりガラス：うっすら透け、ふちがシアン〜バイオレットに光り、中に回路が光る
function glassMaterial(circuit, repeat = [1, 1], glow = 0.9) {
  const map = circuit.clone();
  map.repeat.set(...repeat);
  map.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x7484c4,
    metalness: 0,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    iridescence: 0.45,
    iridescenceIOR: 1.35,
    sheen: 0.3,
    sheenColor: new THREE.Color(0x9fb2ff),
    sheenRoughness: 0.45,
    transparent: true,
    opacity: 0.46,
    envMapIntensity: 1.15,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: glow,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRimA = { value: new THREE.Color(0x22d3ee) };
    sh.uniforms.uRimB = { value: new THREE.Color(0x9b6bff) };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRimA;\nuniform vec3 uRimB;")
      .replace(
        "#include <opaque_fragment>",
        `float fres = pow(1.0 - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 2.3);
        outgoingLight += mix(uRimB, uRimA, 0.5 + 0.5 * normalize(normal).x) * fres * 0.85;
        diffuseColor.a = clamp(diffuseColor.a + fres * 0.45, 0.0, 1.0);
        #include <opaque_fragment>`
      );
  };
  return m;
}

// 下に行くほど細くする（すね・前腕など）
function taper(geo, bottomScale) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.lerp(bottomScale, 1, (p.getY(i) - min.y) / (max.y - min.y));
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// 輪郭（半径, 高さ）を回して作る形。z を縮めて平たい胴にする
function lathe(points, zScale, seg = 28) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.scale(1, 1, zScale);
  g.computeVertexNormals();
  return g;
}

/**
 * @param {{ envMap?: THREE.Texture }} [opts]
 */
// 素材は全員で 1 組を使い回す（何体出しても、回路の絵とシェーダーは 1 つずつ）
let shared = null;
function materials(envMap) {
  if (shared) return shared;
  const circuit = circuitTexture();
  const M = {
    glassBody: glassMaterial(circuit, [2, 1], 2.4),
    glassLimb: glassMaterial(circuit, [1, 1.5], 1.8),
    glassHead: glassMaterial(circuit, [1, 1], 0.15),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c2030, metalness: 0.78, roughness: 0.3, envMapIntensity: 1.3 }),
    darkHi: new THREE.MeshStandardMaterial({ color: 0x2a3042, metalness: 0.7, roughness: 0.24, envMapIntensity: 1.5 }),
    eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 2.3, 2.6), toneMapped: false }),
    line: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.8, 2.1), toneMapped: false }),
    core: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.3, 1.2), transparent: true, opacity: 0.32, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
  M.glassHead.opacity = 0.5;
  for (const k of ["glassBody", "glassLimb", "glassHead", "dark", "darkHi"]) if (envMap) M[k].envMap = envMap;
  return (shared = M);
}

export function createRobot(opts = {}) {
  const M = materials(opts.envMap);
  const { glassBody, glassLimb, glassHead, dark, darkHi } = M;
  const eyeMat = M.eye;
  const coreMat = M.core;

  const mesh = (geo, mat, parent, pos = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    parent.add(m);
    return m;
  };
  const joint = (parent, pos) => {
    const g = new THREE.Group();
    g.position.set(...pos);
    parent.add(g);
    return g;
  };
  const ball = (r) => new THREE.SphereGeometry(r, 18, 12);

  const root = new THREE.Group(); // 立つ位置と向き
  const body = joint(root, [0, 0, 0]); // 跳ねる・上下に揺れる
  // ---- 腰 ----
  const hips = joint(body, [0, 0.95, 0]);
  mesh(lathe([[0, -0.085], [0.05, -0.08], [0.1, -0.05], [0.132, 0.02], [0.128, 0.09], [0.112, 0.125], [0, 0.125]], 0.72), glassBody, hips);
  // ---- 胴（黒い節の腰 → ガラスの胸） ----
  const spine = joint(hips, [0, 0.12, 0]);
  for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(0.098 - i * 0.004, 0.104 - i * 0.004, 0.036, 24).scale(1, 1, 0.74), i % 2 ? darkHi : dark, spine, [0, 0.022 + i * 0.042, 0]);
  const chest = joint(spine, [0, 0.135, 0]);
  const chestMesh = mesh(
    lathe([[0, 0], [0.108, 0], [0.135, 0.06], [0.158, 0.15], [0.172, 0.215], [0.165, 0.255], [0.13, 0.285], [0.05, 0.298], [0, 0.298]], 0.62),
    glassBody,
    chest
  );
  // 胸の中の光（中心が少し光る）
  mesh(ball(0.05).scale(1, 1, 0.6), coreMat, chest, [0, 0.13, 0.01]);
  // ---- 首と頭 ----
  const neck = joint(chest, [0, 0.29, 0]);
  mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.075, 16), dark, neck, [0, 0.025, -0.005]);
  const head = joint(neck, [0, 0.055, 0]);
  mesh(new THREE.CapsuleGeometry(0.092, 0.105, 10, 24).scale(1, 1, 1.1), glassHead, head, [0, 0.135, 0]);
  mesh(ball(0.05).scale(1, 1.3, 1), coreMat, head, [0, 0.1, -0.012]); // 頭の中の紫の光
  // 耳：縦長の黒い部品に、細い光の線（丸い形にすると、横から見たとき目のように見える）
  for (const sx of [1, -1]) {
    mesh(new RoundedBoxGeometry(0.022, 0.07, 0.044, 2, 0.009), dark, head, [sx * 0.094, 0.13, -0.012]);
    mesh(new THREE.BoxGeometry(0.004, 0.046, 0.006), M.line, head, [sx * 0.1055, 0.13, -0.012]);
  }
  const eye = mesh(new RoundedBoxGeometry(0.096, 0.016, 0.02, 2, 0.007), eyeMat, head, [0, 0.165, 0.094]);
  eye.rotation.x = -0.12;

  // ---- 腕（肩の玉 → ガラスの上腕 → 肘 → ガラスの前腕 → 黒い手） ----
  const fingerGeo = new THREE.CapsuleGeometry(0.0085, 0.034, 4, 8);
  function arm(side) {
    const sh = joint(chest, [side * 0.19, 0.21, 0]);
    mesh(ball(0.046), darkHi, sh);
    mesh(taper(new THREE.CapsuleGeometry(0.04, 0.2, 6, 16), 0.85), glassLimb, sh, [0, -0.155, 0]);
    const el = joint(sh, [0, -0.31, 0]);
    mesh(ball(0.036), dark, el);
    mesh(taper(new THREE.CapsuleGeometry(0.034, 0.17, 6, 16), 0.8), glassLimb, el, [0, -0.125, 0]);
    mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.03, 16), dark, el, [0, -0.235, 0]);
    const wr = joint(el, [0, -0.258, 0]);
    mesh(new RoundedBoxGeometry(0.028, 0.068, 0.058, 2, 0.012), dark, wr, [0, -0.04, 0.002]);
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const f = joint(wr, [0, -0.074, 0.021 - i * 0.014]);
      mesh(fingerGeo, darkHi, f, [0, -0.022, 0]);
      fingers.push(f);
    }
    const th = joint(wr, [side * 0.006, -0.03, 0.03]);
    mesh(fingerGeo, darkHi, th, [0, -0.02, 0]);
    th.rotation.x = -0.6;
    return { sh, el, wr, fingers, th, side };
  }
  // 体の左（+x）と右（-x）
  const armL = arm(1);
  const armR = arm(-1);

  // ---- 脚（腰の玉 → ガラスの太もも → 膝 → 黒いすね → 足首 → 足） ----
  function leg(side) {
    const hp = joint(hips, [side * 0.085, -0.01, 0]);
    mesh(ball(0.052), darkHi, hp);
    mesh(taper(new THREE.CapsuleGeometry(0.058, 0.29, 6, 18), 0.78), glassLimb, hp, [0, -0.2, 0]);
    const kn = joint(hp, [0, -0.395, 0]);
    mesh(ball(0.046), darkHi, kn);
    mesh(taper(new THREE.CapsuleGeometry(0.046, 0.32, 6, 18), 0.72), dark, kn, [0, -0.205, 0]);
    const an = joint(kn, [0, -0.42, 0]);
    mesh(ball(0.03), darkHi, an);
    mesh(new RoundedBoxGeometry(0.084, 0.072, 0.175, 3, 0.026), dark, an, [0, -0.068, 0.03]);
    return { hp, kn, an };
  }
  const legL = leg(1);
  const legR = leg(-1);

  root.traverse((o) => {
    if (o.isMesh) o.renderOrder = o.material.transparent ? 2 : 1;
  });

  // ---- 動き ----
  // 状態は外から渡す（向き・歩いた距離・身ぶりの強さ）。ここでは急に変わらないよう滑らかにして角度にする
  const sm = { walk: 0, stride: 1, wave: 0, present: 0, point: 0, look: 0, lookUp: 0, yaw: 0 };
  let phase = 0;
  let lastDist = 0;
  let blinkAt = 2 + Math.random() * 3;
  let jumpT = 0;
  let lastJump = 0;
  const E = (k, dt) => 1 - Math.exp(-dt * k);

  /**
   * @param {number} dt
   * @param {number} t
   * @param {{ dist?: number, walk?: number, wave?: number, present?: number, point?: number, jump?: number, look?: number, lookUp?: number, yaw?: number, presentSide?: number }} st
   */
  function update(dt, t, st) {
    // 進んだ距離から脚の動きを決める（滑らない）。stride が大きいと小走り（歩幅が広く、脚を大きく振る）
    sm.stride += ((st.stride ?? 1) - sm.stride) * E(6, dt);
    const R = sm.stride - 1;
    const dist = st.dist ?? 0;
    phase += (Math.abs(dist - lastDist) / (STRIDE * sm.stride)) * Math.PI * 2;
    lastDist = dist;
    for (const k of ["walk", "wave", "present", "point", "look", "lookUp"]) sm[k] += ((st[k] ?? 0) - sm[k]) * E(k === "walk" ? 8 : 5, dt);
    // 向き：最短の回り方で向きを変える
    let dy = (st.yaw ?? 0) - sm.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    sm.yaw += dy * E(7, dt);
    root.rotation.y = sm.yaw;

    const w = sm.walk;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const idle = 1 - w;
    // 体：歩くと上下に揺れ、立っているときは呼吸と重心の移動
    body.position.y = w * 0.02 * Math.cos(phase * 2) + idle * 0.004 * Math.sin(t * 1.6);
    hips.position.x = idle * 0.012 * Math.sin(t * 0.7);
    hips.rotation.y = w * 0.08 * s;
    hips.rotation.z = w * 0.03 * c + idle * 0.02 * Math.sin(t * 0.7);
    spine.rotation.y = -w * 0.12 * s;
    spine.rotation.x = w * (0.05 + 0.1 * R);
    spine.rotation.z = -hips.rotation.z * 0.8;
    chestMesh.scale.set(1 + idle * 0.012 * Math.sin(t * 1.6), 1, 1);

    // 脚：振り出す脚は膝を曲げ、つま先を上げる
    const legPose = (L, sgn) => {
      const ss = s * sgn;
      const cc = c * sgn;
      L.hp.rotation.x = w * -(0.36 + 0.14 * R) * ss;
      L.kn.rotation.x = w * (0.06 + (0.55 + 0.45 * R) * Math.pow(Math.max(0, cc), 1.6)) + idle * 0.03;
      L.an.rotation.x = -(L.hp.rotation.x + L.kn.rotation.x) * 0.85;
      L.hp.rotation.z = sgn * 0.025;
    };
    legPose(legL, 1);
    legPose(legR, -1);

    // 跳ねる（喜ぶ）：外から渡す番号 jump が変わった瞬間から 0.9 秒
    // （描く側がコマを間引いても取りこぼさないよう、1 コマだけの合図ではなく番号で伝える）
    if ((st.jump ?? 0) !== lastJump) {
      lastJump = st.jump ?? 0;
      if (lastJump) jumpT = 0.9;
    }
    let jy = 0;
    if (jumpT > 0) {
      jumpT -= dt;
      const k = 1 - jumpT / 0.9;
      jy = Math.max(0, Math.sin(k * Math.PI)) * 0.22;
      const crouch = Math.max(0, Math.sin(k * Math.PI * 2 + Math.PI)) * 0.25;
      for (const L of [legL, legR]) {
        L.hp.rotation.x -= crouch;
        L.kn.rotation.x += crouch * 2;
        L.an.rotation.x -= crouch;
      }
    }
    body.position.y += jy;

    // 腕：歩くと脚と反対に振る。そこに身ぶりを重ねる
    const armPose = (A, sgn) => {
      A.sh.rotation.set(w * (0.34 + 0.2 * R) * s * sgn, 0, A.side * (0.09 + idle * 0.01 * Math.sin(t * 1.6)));
      A.el.rotation.set(-(0.18 + w * (0.18 + 0.5 * R) + w * 0.1 * s * sgn), 0, 0);
      A.wr.rotation.set(0, 0, 0);
      for (const f of A.fingers) f.rotation.x = -0.25;
    };
    armPose(armL, 1);
    armPose(armR, -1);
    const lerpRot = (obj, x, y, z, k) => {
      obj.rotation.x += (x - obj.rotation.x) * k;
      obj.rotation.y += (y - obj.rotation.y) * k;
      obj.rotation.z += (z - obj.rotation.z) * k;
    };
    // 手を振る（右腕を上げ、前腕を左右に）
    if (sm.wave > 0.001) {
      const k = sm.wave;
      lerpRot(armR.sh, -0.2, 0, -1.85, k);
      lerpRot(armR.el, 0, 0, -1.05 + 0.32 * Math.sin(t * 8), k);
      lerpRot(armR.wr, 0, 0, 0, k);
      for (const f of armR.fingers) f.rotation.x += (0 - f.rotation.x) * k;
    }
    // 手で示す（左腕を横前に出し、手のひらを上に）
    if (sm.present > 0.001) {
      const k = sm.present;
      const A = (st.presentSide ?? 1) > 0 ? armL : armR;
      lerpRot(A.sh, -0.75, 0, A.side * 0.78, k);
      lerpRot(A.el, -0.55, A.side * -1.3, 0, k);
      lerpRot(A.wr, 0, 0, A.side * -0.2, k);
      for (const f of A.fingers) f.rotation.x += (0.05 - f.rotation.x) * k;
    }
    // 指さす（右腕をまっすぐ横前へ、人さし指だけ伸ばす）
    if (sm.point > 0.001) {
      const k = sm.point;
      lerpRot(armR.sh, -0.45, 0, -1.3, k);
      lerpRot(armR.el, -0.08, 0, 0, k);
      lerpRot(armR.wr, 0, 0, 0, k);
      armR.fingers.forEach((f, i) => (f.rotation.x += ((i === 0 ? 0 : -1.7) - f.rotation.x) * k));
    }
    // 跳ねるときは両手を上げる
    if (jumpT > 0) {
      const k = Math.sin((1 - jumpT / 0.9) * Math.PI);
      lerpRot(armL.sh, 0, 0, 2.3, k);
      lerpRot(armR.sh, 0, 0, -2.3, k);
    }

    // 頭：見る方向・呼吸に合わせたわずかな揺れ・指さす方向を見る
    head.rotation.y = sm.look * 0.7 + sm.point * -0.5;
    head.rotation.x = -sm.lookUp * 0.25 + idle * 0.02 * Math.sin(t * 1.1);
    neck.rotation.z = idle * 0.03 * Math.sin(t * 0.5);
    // まばたき（目の光の帯が一瞬細くなる）
    blinkAt -= dt;
    let blink = 1;
    if (blinkAt < 0.12) blink = Math.abs(blinkAt - 0.06) / 0.06;
    if (blinkAt <= 0) blinkAt = 2.5 + Math.random() * 3.5;
    eye.scale.y = Math.max(0.15, blink);
  }

  return { root, update };
}

// 足もとの影（ページの上に立って見えるように）
export function createShadow() {
  const size = 128;
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(0.5, "rgba(0,0,0,0.25)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.renderOrder = 0;
  return m;
}
