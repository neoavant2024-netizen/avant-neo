// 候補 C：AI チップ
// 黒いガラスのような半導体のチップが宙に浮き、表面の回路を光が中心から外へ走る。
// 下には光の配線が広がる基板があり、データの粒がチップから立ち上る。
// 「変化」を上げると、部品が上下に分かれる（分解図のように開く）。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { circuitCanvas, glowSprite } from "./common.js";
import { makeCanvas } from "./canvas.js";

// 回路の模様（白黒の型）に、中心から外へ広がる光の波を走らせる材質
function flowMaterial(mask, { radius = 0.5, base = 0.28, falloff = 0.0, speed = 0.35 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMask: { value: mask },
      uTime: { value: 0 },
      uBoost: { value: 1 },
      uCyan: { value: new THREE.Color(0x22d3ee) },
      uViolet: { value: new THREE.Color(0x8b5cf6) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMask;
      uniform float uTime;
      uniform float uBoost;
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      varying vec2 vUv;
      void main() {
        float m = texture2D(uMask, vUv).r;
        vec2 p = vUv - 0.5;
        float d = max(abs(p.x), abs(p.y)) / ${radius.toFixed(3)};
        float wave = fract(d * 1.6 - uTime * ${speed.toFixed(3)});
        float band = smoothstep(0.0, 0.06, wave) * smoothstep(0.22, 0.06, wave);
        float ang = atan(p.y, p.x);
        float sweep = 0.5 + 0.5 * sin(ang * 3.0 + uTime * 0.7);
        vec3 col = mix(uCyan, uViolet, clamp(d * 0.9 + sweep * 0.35, 0.0, 1.0));
        float fade = 1.0 - smoothstep(${(1 - falloff).toFixed(3)}, 1.0, d);
        float a = m * (${base.toFixed(3)} + band * 1.4) * fade * uBoost;
        gl_FragColor = vec4(mix(col, vec3(1.0), band * 0.45), a);
      }
    `,
  });
}

// 基板の配線：チップの端子 1 本ごとに、まっすぐ出て 45 度で広がり、また外へまっすぐ伸びる（本物の基板のような整った束）
function boardCanvas(size, planeSize, seed = 3) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  const px = size / planeSize; // 1 単位あたりの画素
  const cx = size / 2;
  g.strokeStyle = "#fff";
  g.fillStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  // チップの置き場所の枠
  g.lineWidth = 2;
  g.strokeRect(cx - 0.98 * px, cx - 0.98 * px, 1.96 * px, 1.96 * px);
  for (let side = 0; side < 4; side++) {
    // 外向き（ox, oy）と横向き（lx, ly）
    const [ox, oy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
    const [lx, ly] = [-oy, ox];
    for (let i = 0; i < 14; i++) {
      const along = -0.72 + (i / 13) * 1.44;
      if (rnd() < 0.12) continue;
      const sign = Math.sign(along) || 1;
      const L1 = (0.12 + rnd() * 0.12) * px;
      const spread = Math.abs(along) * (0.5 + rnd() * 0.2) * px;
      const L3 = (0.35 + rnd() * 0.9) * px;
      let x = cx + (ox * 1.04 + lx * along) * px;
      let y = cx + (oy * 1.04 + ly * along) * px;
      g.lineWidth = rnd() < 0.15 ? 4.5 : 2.6;
      g.beginPath();
      g.moveTo(x, y);
      x += ox * L1; y += oy * L1; g.lineTo(x, y);
      x += (ox + lx * sign) * spread; y += (oy + ly * sign) * spread; g.lineTo(x, y);
      x += ox * L3; y += oy * L3; g.lineTo(x, y);
      // ときどき、もう一度曲がって伸びる
      if (rnd() < 0.35) {
        const L4 = (0.2 + rnd() * 0.4) * px;
        x += (ox + lx * sign) * L4 * 0.7; y += (oy + ly * sign) * L4 * 0.7; g.lineTo(x, y);
        x += ox * L4; y += oy * L4; g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath();
      g.arc(x, y, 6, 0, Math.PI * 2);
      g.lineWidth = 2.5;
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

export function createChip() {
  const root = new THREE.Group();
  // チップは上面を手前に向けて少し傾ける
  const body = new THREE.Group();
  body.rotation.set(0.95, 0, 0);
  root.add(body);

  // ---- 土台（パッケージ）----
  const pkgMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0f1c,
    metalness: 0.35,
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.2,
  });
  const pkg = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.16, 1.7, 4, 0.05), pkgMat);
  body.add(pkg);

  // ---- 端子（4 辺に 14 本ずつ）----
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd9e2f2, metalness: 1, roughness: 0.18 });
  const pins = new THREE.InstancedMesh(new RoundedBoxGeometry(0.06, 0.035, 0.2, 2, 0.012), pinMat, 56);
  const m = new THREE.Matrix4();
  let k = 0;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 14; i++) {
      const along = -0.72 + (i / 13) * 1.44;
      const out = 0.93;
      const p = side === 0 ? [along, -0.03, -out] : side === 1 ? [out, -0.03, along] : side === 2 ? [along, -0.03, out] : [-out, -0.03, along];
      m.compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side % 2 ? Math.PI / 2 : 0), new THREE.Vector3(1, 1, 1));
      pins.setMatrixAt(k++, m);
    }
  }
  body.add(pins);

  // ---- 上のふた（黒いガラス）と、その上の回路の光 ----
  const lidMat = new THREE.MeshPhysicalMaterial({
    color: 0x05070e,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.6,
  });
  const lid = new THREE.Group();
  lid.add(new THREE.Mesh(new RoundedBoxGeometry(1.22, 0.07, 1.22, 3, 0.025), lidMat));
  const dieMask = circuitCanvas(1024, { mode: "radial", seed: 5, lines: 160, inner: 0.1, outer: 0.48, width: 2.2 });
  const dieFlow = flowMaterial(dieMask, { radius: 0.5, base: 0.45, speed: 0.4 });
  const die = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.16), dieFlow);
  die.rotation.x = -Math.PI / 2;
  die.position.y = 0.037;
  lid.add(die);
  // 中心の核の光
  const coreGlow = glowSprite(0.75);
  coreGlow.position.y = 0.06;
  lid.add(coreGlow);
  lid.position.y = 0.115;
  body.add(lid);

  // ---- 下の基板：チップの外へ放射状に伸びる配線 ----
  const BOARD = 5;
  const boardMask = boardCanvas(2048, BOARD, 21);
  const boardFlow = flowMaterial(boardMask, { radius: 0.5, base: 0.22, falloff: 0.6, speed: 0.22 });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(BOARD, BOARD), boardFlow);
  board.rotation.x = -Math.PI / 2;
  board.position.y = -0.2;
  body.add(board);

  // ---- 立ち上るデータの粒 ----
  const P = 260;
  const seeds = new Float32Array(P * 3);
  for (let i = 0; i < P; i++) seeds.set([(Math.random() - 0.5) * 1.1, Math.random(), (Math.random() - 0.5) * 1.1], i * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const pUniforms = { uTime: { value: 0 }, uOpen: { value: 0 }, uPR: { value: Math.min(devicePixelRatio, 2) } };
  const pMat = new THREE.ShaderMaterial({
    uniforms: pUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      uniform float uPR;
      varying float vA;
      varying float vMix;
      void main() {
        float life = fract(position.y + uTime * (0.12 + fract(position.x * 17.0) * 0.1));
        vec3 p = vec3(position.x * (1.0 + life * 0.6), 0.15 + life * (1.4 + uOpen * 0.8), position.z * (1.0 + life * 0.6));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + fract(position.z * 31.0) * 3.0) * uPR * (6.0 / -mv.z);
        vA = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.55, 1.0, life)) * (0.5 + uOpen * 0.5);
        vMix = fract(position.x * 9.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying float vMix;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA;
        vec3 col = mix(vec3(0.13, 0.83, 0.93), vec3(0.55, 0.36, 0.96), vMix);
        gl_FragColor = vec4(col * 1.4, a);
      }
    `,
  });
  const particles = new THREE.Points(pGeo, pMat);
  body.add(particles);

  return {
    root,
    update(t, dt, open) {
      dieFlow.uniforms.uTime.value = t;
      boardFlow.uniforms.uTime.value = t;
      dieFlow.uniforms.uBoost.value = 1 + open * 0.8;
      boardFlow.uniforms.uBoost.value = 1 + open * 0.6;
      pUniforms.uTime.value = t;
      pUniforms.uOpen.value = open;
      // 分解図のように、ふたは上へ、基板は下へ
      lid.position.y = 0.115 + open * 0.55;
      board.position.y = -0.2 - open * 0.35;
      pins.position.y = -open * 0.12;
      // ゆっくり浮遊
      body.position.y = Math.sin(t * 0.9) * 0.05;
      body.rotation.z = Math.sin(t * 0.5) * 0.04;
      const pulse = 0.8 + Math.sin(t * 2.4) * 0.2;
      coreGlow.scale.setScalar((0.6 + open * 0.5) * pulse);
    },
  };
}
