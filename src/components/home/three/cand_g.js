// 候補 G：アテンション（考えが層を昇る）
// 文章を扱う AI（トランスフォーマー）が、言葉どうしの関係（注意＝アテンション）を層ごとに計算していく様子。
// 5 枚のガラスの層の一番下に入力の言葉が刻まれ、光の波が層から層へ昇り、最上段に答え「価値」が浮かぶ。
// 層の間は光の弧（どの言葉がどの言葉に注目したか）でつながり、波が通ると弧を光が走る。
// マウスを層の上に置くと、その位置の言葉に関わる結び付きだけが浮かび上がる。
// 「変化」を上げると、層の間が広がる（分解図のように中が見える）。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { rng, JP_FONT } from "./common2.js";
import { glowSprite } from "./common.js";
import { makeCanvas } from "./canvas.js";

const L = 5; // 層の数
const G = 4; // 1 層の言葉の並び（4×4）
const SP = 0.5; // 言葉の間隔
const PLATE = 2.15; // 層の板の大きさ
const WORDS = ["AI", "Web", "データ", "業務", "改善", "自動化", "分析", "設計", "開発", "運用", "学習", "予測", "生成", "検索", "対話", "提案"];

// 層の板に刻む模様。赤＝いつも見える線、緑だけの部分＝答えが出たときだけ光る文字
function plateCanvas(layer) {
  const S = 1024;
  const c = makeCanvas(S, S);
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, S, S);
  const cellPx = (SP / PLATE) * S;
  const center = (i) => S / 2 + (i - (G - 1) / 2) * cellPx;
  // 細かい方眼
  g.strokeStyle = "rgb(40,40,40)";
  g.lineWidth = 1;
  for (let k = 0; k <= 32; k++) {
    const p = (k / 32) * S;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
  }
  // 外枠と、言葉ごとの区画
  g.strokeStyle = "rgb(150,150,150)";
  g.lineWidth = 4;
  g.strokeRect(10, 10, S - 20, S - 20);
  g.strokeStyle = "rgb(95,95,95)";
  g.lineWidth = 2;
  for (let gz = 0; gz < G; gz++) {
    for (let gx = 0; gx < G; gx++) {
      const x = center(gx), y = center(gz);
      const h = cellPx * 0.42;
      g.beginPath();
      g.roundRect(x - h, y - h, h * 2, h * 2, 14);
      g.stroke();
    }
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (layer === 0) {
    // 入力の言葉
    g.fillStyle = "rgb(255,255,255)";
    g.font = `700 40px ${JP_FONT}`;
    for (let i = 0; i < G * G; i++) {
      const gx = i % G, gz = Math.floor(i / G);
      g.fillText(WORDS[i], center(gx), center(gz) + cellPx * 0.24);
    }
  } else if (layer < L - 1) {
    // 途中の層：計算中の数値（重み）
    g.fillStyle = "rgb(120,120,120)";
    g.font = "500 19px Consolas, ui-monospace, monospace";
    let s = 17 + layer * 31;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let gz = 0; gz < G; gz++) {
      for (let gx = 0; gx < G; gx++) {
        for (let k = 0; k < 4; k++) {
          const v = (rnd() * 2 - 1).toFixed(2);
          const ox = (k % 2 ? 1 : -1) * cellPx * 0.2;
          const oy = cellPx * (k < 2 ? 0.2 : 0.3);
          g.fillText(v, center(gx) + ox, center(gz) + oy);
        }
      }
    }
  } else {
    // 最上段：答え（緑だけ＝答えが出たときに光る）
    g.fillStyle = "rgb(0,255,0)";
    g.font = `900 250px ${JP_FONT}`;
    g.fillText("価値", S / 2, S / 2 + 12);
  }
  // 層の名前（左下）
  g.textAlign = "left";
  g.fillStyle = "rgb(200,200,200)";
  g.font = `700 30px ${JP_FONT}`;
  g.fillText(layer === 0 ? "入力" : layer === L - 1 ? "出力" : `第${layer}層`, 34, S - 44);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

export function createAttention() {
  const root = new THREE.Group();
  const r = rng(321);
  const cell = (i) => (i - (G - 1) / 2) * SP;
  const nodeXZ = [];
  for (let gz = 0; gz < G; gz++) for (let gx = 0; gx < G; gx++) nodeXZ.push([cell(gx), cell(gz)]);
  const NODES = G * G;

  const uniforms = {
    uTime: { value: 0 },
    uGap: { value: 0.45 },
    uWave: { value: -1 },
    uPtr: { value: 0 },
    uPtrXZ: { value: new THREE.Vector2(9, 9) },
    uPR: { value: Math.min(devicePixelRatio, 2) },
    uCyan: { value: new THREE.Color(0x22d3ee) },
    uViolet: { value: new THREE.Color(0x8b5cf6) },
    uPink: { value: new THREE.Color(0xf472d0) },
  };

  // ---- 層の板：暗いガラス、光る縁、刻まれた模様 ----
  const glassGeo = new RoundedBoxGeometry(PLATE, 0.035, PLATE, 2, 0.014);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1430,
    metalness: 0.1,
    roughness: 0.12,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    iridescence: 0.45,
    envMapIntensity: 1.3,
    depthWrite: false,
  });
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(PLATE, 0.035, PLATE));
  const faceGeo = new THREE.PlaneGeometry(PLATE, PLATE);
  const plates = [];
  for (let i = 0; i < L; i++) {
    const grp = new THREE.Group();
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.renderOrder = 1;
    grp.add(glass);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x7fefff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    grp.add(new THREE.LineSegments(edgeGeo, edgeMat));
    const faceU = { uMap: { value: plateCanvas(i) }, uLit: { value: 0 }, uOut: { value: 0 }, uCol: { value: new THREE.Color(i === 0 ? 0x7fefff : i === L - 1 ? 0xc9b6ff : 0x8fa8ff) } };
    const face = new THREE.Mesh(
      faceGeo,
      new THREE.ShaderMaterial({
        uniforms: faceU,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform float uLit;
          uniform float uOut;
          uniform vec3 uCol;
          varying vec2 vUv;
          void main() {
            vec4 m = texture2D(uMap, vUv);
            float always = m.r;
            float answer = max(m.g - m.r, 0.0);
            float a = always * (0.32 + uLit * 1.0) + answer * uOut * 1.2;
            vec3 col = mix(uCol, vec3(1.0), uLit * 0.35 + answer * uOut * 0.3);
            gl_FragColor = vec4(col, min(a, 1.0));
          }
        `,
      })
    );
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.019;
    face.renderOrder = 2;
    grp.add(face);
    root.add(grp);
    plates.push({ grp, faceU, edgeMat });
  }

  // ---- 注意の弧：上の層の言葉それぞれが、下の層の 4 つの言葉に注目する ----
  const SEG = 24;
  const arcAB = [];
  const arcInfo = [];
  let arcCount = 0;
  for (let layer = 0; layer < L - 1; layer++) {
    for (let u = 0; u < NODES; u++) {
      const picks = new Set([u]);
      while (picks.size < 4) picks.add(Math.floor(r() * NODES));
      for (const lo of picks) {
        const w = lo === u ? 0.55 : 0.3 + r() * 0.7;
        const [ax, az] = nodeXZ[lo];
        const [bx, bz] = nodeXZ[u];
        for (let s = 0; s < SEG; s++) {
          for (const tt of [s / SEG, (s + 1) / SEG]) {
            arcAB.push(ax, az, bx, bz);
            arcInfo.push(layer, tt, w);
          }
        }
        arcCount++;
      }
    }
  }
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(arcInfo.length), 3));
  arcGeo.setAttribute("aAB", new THREE.BufferAttribute(new Float32Array(arcAB), 4));
  arcGeo.setAttribute("aInfo", new THREE.BufferAttribute(new Float32Array(arcInfo), 3));
  const arcMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uGap;
      uniform float uWave;
      uniform float uPtr;
      uniform vec2 uPtrXZ;
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      attribute vec4 aAB;
      attribute vec3 aInfo;
      varying vec3 vC;
      varying float vA;
      void main() {
        float layer = aInfo.x;
        float t = aInfo.y;
        float w = aInfo.z;
        float y0 = (layer - 2.0) * uGap;
        vec3 A = vec3(aAB.x, y0 + 0.02, aAB.y);
        vec3 B = vec3(aAB.z, y0 + uGap - 0.02, aAB.w);
        vec2 mxz = (aAB.xy + aAB.zw) * 0.5;
        vec3 C = (A + B) * 0.5 + vec3(mxz.x, 0.0, mxz.y) * (0.35 + w * 0.5);
        vec3 P = mix(mix(A, C, t), mix(C, B, t), t);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
        float pulse = exp(-pow(layer + t - uWave, 2.0) * 16.0);
        float focus = smoothstep(0.32, 0.0, min(distance(aAB.zw, uPtrXZ), distance(aAB.xy, uPtrXZ)));
        vC = mix(mix(uViolet, uCyan, t), vec3(1.0), pulse * 0.55 + focus * uPtr * 0.3);
        float base = (0.1 + w * 0.2 + pulse * w * 1.6);
        vA = base * mix(1.0, 0.3, uPtr) + focus * uPtr * (0.6 + w * 0.8);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      varying float vA;
      void main() { gl_FragColor = vec4(vC, vA); }
    `,
  });
  const arcs = new THREE.LineSegments(arcGeo, arcMat);
  arcs.frustumCulled = false;
  root.add(arcs);

  // ---- 言葉の点：小さな光る立方体と、波が通ると大きく光るにじみ ----
  const cubeMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), cubeMat, L * NODES);
  cubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const nodeW = Array.from({ length: L * NODES }, () => 0.45 + r() * 0.55);
  const glowPos = new Float32Array(L * NODES * 3);
  const glowInfo = new Float32Array(L * NODES * 2);
  for (let l = 0; l < L; l++) {
    for (let k = 0; k < NODES; k++) {
      const i = l * NODES + k;
      glowPos.set([nodeXZ[k][0], 0, nodeXZ[k][1]], i * 3);
      glowInfo.set([l, nodeW[i]], i * 2);
    }
  }
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute("aInfo", new THREE.BufferAttribute(glowInfo, 2));
  const glowMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uGap;
      uniform float uWave;
      uniform float uPR;
      uniform float uPtr;
      uniform vec2 uPtrXZ;
      attribute vec2 aInfo;
      varying float vAct;
      void main() {
        vec3 p = vec3(position.x, (aInfo.x - 2.0) * uGap + 0.03, position.z);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float act = exp(-pow(aInfo.x - uWave, 2.0) * 3.0) * aInfo.y;
        act += uPtr * smoothstep(0.3, 0.0, distance(position.xz, uPtrXZ)) * 0.8;
        vAct = act;
        gl_PointSize = (10.0 + act * 46.0) * uPR * (7.0 / -mv.z);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      varying float vAct;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a * (0.25 + vAct * 0.9);
        gl_FragColor = vec4(mix(uViolet, uCyan, clamp(vAct, 0.0, 1.0)) * 1.3, a);
      }
    `,
  });
  const glows = new THREE.Points(glowGeo, glowMat);
  glows.frustumCulled = false;
  root.add(cubes, glows);

  // 答えが出たときに最上段から立ち上る光
  const beam = glowSprite(1.6, [
    [0, "rgba(255,255,255,0.9)"],
    [0.2, "rgba(170,240,255,0.55)"],
    [0.55, "rgba(139,92,246,0.18)"],
    [1, "rgba(139,92,246,0)"],
  ]);
  root.add(beam);

  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  const dim = new THREE.Color(0x231c4a);
  const cyan = new THREE.Color(0x22d3ee);
  const PERIOD = 4.6;
  let wave = -1;
  let out = 0;
  const ptrXZ = new THREE.Vector2(9, 9);
  let ptrOn = 0;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  return {
    root,
    view: { pos: [5.2, 3.5, 6.3], target: [0, -0.05, 0], rotate: 0.45, maxDist: 16 },
    hud() {
      if (wave < 0) return `言語AIの推論　入力：16 語　注意の結び付き ${arcCount} 本`;
      if (wave < L - 0.5) return `言語AIの推論　${wave < 0.5 ? "入力の言葉を読み込み中" : `第${Math.min(L - 2, Math.max(1, Math.round(wave)))}層で注意を計算中`}　結び付き ${arcCount} 本`;
      return "言語AIの推論　答えを出力：価値";
    },
    update(t, dt, open, input) {
      const gap = 0.45 + open * 0.27;
      uniforms.uGap.value = gap;
      uniforms.uTime.value = t;
      wave = ((t % PERIOD) / PERIOD) * (L + 1.4) - 0.7;
      uniforms.uWave.value = wave;
      out = wave > L - 1.2 ? Math.min(1, out + dt * 3) : out * Math.exp(-dt * 1.4);
      // マウス：高さ 0 の面との交点
      const onPlane = input.ray.intersectPlane(plane, hit);
      const inside = onPlane && Math.abs(hit.x) < PLATE / 2 && Math.abs(hit.z) < PLATE / 2;
      if (inside) ptrXZ.set(hit.x, hit.z);
      ptrOn += ((inside ? input.strength : 0) - ptrOn) * (1 - Math.exp(-dt * 6));
      uniforms.uPtr.value = ptrOn;
      uniforms.uPtrXZ.value.copy(ptrXZ);
      for (let l = 0; l < L; l++) {
        const y = (l - 2) * gap;
        const p = plates[l];
        p.grp.position.y = y;
        const lit = Math.exp(-Math.pow(l - wave, 2) * 3);
        p.faceU.uLit.value = lit;
        p.faceU.uOut.value = l === L - 1 ? out : 0;
        p.edgeMat.opacity = 0.35 + lit * 0.65;
        for (let k = 0; k < NODES; k++) {
          const i = l * NODES + k;
          m.makeTranslation(nodeXZ[k][0], y + 0.05, nodeXZ[k][1]);
          cubes.setMatrixAt(i, m);
          const near = ptrOn * Math.max(0, 1 - Math.hypot(nodeXZ[k][0] - ptrXZ.x, nodeXZ[k][1] - ptrXZ.y) / 0.3);
          const act = Math.min(1.4, lit * nodeW[i] + near);
          col.copy(dim).lerp(cyan, Math.min(1, act)).multiplyScalar(1 + act * 1.6);
          cubes.setColorAt(i, col);
        }
      }
      cubes.instanceMatrix.needsUpdate = true;
      cubes.instanceColor.needsUpdate = true;
      beam.position.y = 2 * gap + 0.25 + out * 0.35;
      beam.scale.set(1.2 + out * 1.2, 1.6 + out * 2.4, 1);
      beam.material.opacity = out * 0.9;
    },
  };
}
