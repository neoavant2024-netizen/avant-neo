// 候補 A：ニューラル・スフィア
// 光る点（神経）が球の形に並び、近い点どうしが細い光の線でつながる。信号の光が線を走る。
// 「変化」を上げると、網がほどけて外へ広がる。
import * as THREE from "three";
import { glowSprite, NOISE_GLSL } from "./common.js";

export function createNeural() {
  const root = new THREE.Group();
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  // ---- 点（神経）を並べる：外側の殻はフィボナッチ球、内側にも少し散らす ----
  const OUTER = 560;
  const INNER = 170;
  const N = OUTER + INNER;
  const base = new Float32Array(N * 3);
  const rand = new Float32Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < OUTER; i++) {
    const y = 1 - (i / (OUTER - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const j = 1 + (rnd() - 0.5) * 0.06;
    base.set([Math.cos(th) * r * j, y * j, Math.sin(th) * r * j], i * 3);
    rand[i] = rnd();
  }
  for (let i = OUTER; i < N; i++) {
    const u = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const rr = 0.3 + Math.pow(rnd(), 0.7) * 0.55;
    const q = Math.sqrt(1 - u * u);
    base.set([q * Math.cos(th) * rr, u * rr, q * Math.sin(th) * rr], i * 3);
    rand[i] = rnd();
  }

  // ---- 線（つながり）：それぞれの点から近い 3 点へ ----
  const pairs = new Set();
  const v = (i) => new THREE.Vector3(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
  for (let i = 0; i < N; i++) {
    const a = v(i);
    const near = [];
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      const d = a.distanceToSquared(v(j));
      if (d < 0.16) near.push([d, j]);
    }
    near.sort((p, q) => p[0] - q[0]);
    const k = i < OUTER ? 3 : 2;
    for (const [, j] of near.slice(0, k)) pairs.add(i < j ? `${i}-${j}` : `${j}-${i}`);
  }
  const E = pairs.size;
  const lBase = new Float32Array(E * 2 * 3);
  const lNodeRand = new Float32Array(E * 2);
  const lEdgeRand = new Float32Array(E * 2);
  const lT = new Float32Array(E * 2);
  let e = 0;
  for (const key of pairs) {
    const [i, j] = key.split("-").map(Number);
    const er = rnd();
    lBase.set(base.subarray(i * 3, i * 3 + 3), e * 6);
    lBase.set(base.subarray(j * 3, j * 3 + 3), e * 6 + 3);
    lNodeRand[e * 2] = rand[i];
    lNodeRand[e * 2 + 1] = rand[j];
    lEdgeRand[e * 2] = er;
    lEdgeRand[e * 2 + 1] = er;
    lT[e * 2] = 0;
    lT[e * 2 + 1] = 1;
    e++;
  }

  const uniforms = {
    uTime: { value: 0 },
    uOpen: { value: 0 },
    uPR: { value: Math.min(devicePixelRatio, 2) },
    uCyan: { value: new THREE.Color(0x22d3ee) },
    uViolet: { value: new THREE.Color(0x8b5cf6) },
  };

  // 点と線で共通の「ほどけ方」：変化に応じて外へ、少し揺らぎながら広がる
  const DISPLACE = /* glsl */ `
    ${NOISE_GLSL}
    uniform float uTime;
    uniform float uOpen;
    vec3 displaceNode(vec3 p, float r) {
      float wob = snoise(p * 1.7 + vec3(uTime * 0.18)) * 0.035;
      float spread = uOpen * (0.25 + r * 0.75);
      vec3 dir = normalize(p + 1e-5);
      vec3 drift = vec3(snoise(p * 2.3 + 3.1), snoise(p * 2.3 + 7.7), snoise(p * 2.3 + 11.3)) * 0.22 * uOpen;
      return p * (1.0 + wob) + dir * spread + drift;
    }
  `;

  // ---- 点の描画 ----
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(base, 3));
  pGeo.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
  const pMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${DISPLACE}
      uniform float uPR;
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      attribute float aRand;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec3 p = displaceNode(position, aRand);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float big = step(0.93, aRand);
        float size = mix(0.045, 0.085, aRand * aRand) + big * 0.07;
        gl_PointSize = size * 420.0 * uPR / -mv.z;
        gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45 * sin(uTime * (1.2 + aRand * 2.0) + aRand * 60.0);
        vColor = mix(uCyan, uViolet, smoothstep(-0.9, 0.9, position.y + (aRand - 0.5) * 0.6));
        vColor = mix(vColor, vec3(1.0), big * 0.6);
        // 奥の点は暗く（立体の奥行き）
        float depth = smoothstep(-8.0, -5.2, mv.z);
        vAlpha = tw * mix(0.4, 1.0, depth) * (1.0 + big * 0.6);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        float core = smoothstep(0.18, 0.0, d);
        float halo = smoothstep(0.5, 0.15, d) * 0.35;
        gl_FragColor = vec4(vColor * (1.0 + core * 2.2), min(1.0, (a * 0.75 + halo) * vAlpha));
      }
    `,
  });
  root.add(new THREE.Points(pGeo, pMat));

  // ---- 線の描画（信号が走る）----
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute("position", new THREE.BufferAttribute(lBase, 3));
  lGeo.setAttribute("aNodeRand", new THREE.BufferAttribute(lNodeRand, 1));
  lGeo.setAttribute("aEdgeRand", new THREE.BufferAttribute(lEdgeRand, 1));
  lGeo.setAttribute("aT", new THREE.BufferAttribute(lT, 1));
  const lMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${DISPLACE}
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      attribute float aNodeRand;
      attribute float aEdgeRand;
      attribute float aT;
      varying float vT;
      varying float vEdge;
      varying vec3 vColor;
      varying float vDepth;
      void main() {
        vec3 p = displaceNode(position, aNodeRand);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vT = aT;
        vEdge = aEdgeRand;
        vColor = mix(uCyan, uViolet, smoothstep(-0.9, 0.9, position.y));
        vDepth = smoothstep(-8.0, -5.2, mv.z);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpen;
      varying float vT;
      varying float vEdge;
      varying vec3 vColor;
      varying float vDepth;
      void main() {
        float carrier = step(0.42, fract(vEdge * 13.7));
        float speed = 0.35 + fract(vEdge * 7.1) * 0.6;
        float head = fract(uTime * speed + vEdge * 5.0);
        float dir = step(0.5, fract(vEdge * 3.3));
        float t = mix(vT, 1.0 - vT, dir);
        float trail = smoothstep(0.25, 0.0, head - t) * step(t, head);
        float pulse = carrier * trail * (1.0 - uOpen * 0.5);
        float baseA = 0.17 * (1.0 - uOpen * 0.65);
        vec3 col = mix(vColor, vec3(1.0), pulse * 0.5) * (1.0 + pulse * 0.8);
        float a = min(1.0, baseA + pulse) * mix(0.3, 1.0, vDepth);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  root.add(new THREE.LineSegments(lGeo, lMat));

  // ---- 中心の光と、内側の正二十面体の骨組み ----
  const atmosphere = glowSprite(3.4, [
    [0, "rgba(139,92,246,0.22)"],
    [0.45, "rgba(80,120,255,0.10)"],
    [1, "rgba(34,211,238,0)"],
  ]);
  root.add(atmosphere);
  const glow = glowSprite(0.9, [
    [0, "rgba(255,255,255,1)"],
    [0.12, "rgba(170,245,255,0.95)"],
    [0.35, "rgba(34,211,238,0.35)"],
    [1, "rgba(139,92,246,0)"],
  ]);
  root.add(glow);
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.2, 1)),
    new THREE.LineBasicMaterial({ color: 0x8b9cff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  root.add(shell);

  // ---- 外を回る細い軌道の輪（2 本） ----
  const orbitMat = new THREE.PointsMaterial({ color: 0x9fb4ff, size: 0.012, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const orbits = [];
  for (const [rx, rz, r] of [[1.2, 0.3, 1.32], [-0.5, -0.9, 1.45]]) {
    const pts = new THREE.EllipseCurve(0, 0, r, r).getPoints(220).map((p) => new THREE.Vector3(p.x, 0, p.y));
    const o = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
    o.rotation.set(rx, 0, rz);
    orbits.push(o);
    root.add(o);
  }

  return {
    root,
    update(t, dt, open) {
      uniforms.uTime.value = t;
      uniforms.uOpen.value = open;
      shell.rotation.y += dt * 0.6;
      shell.rotation.x += dt * 0.25;
      const pulse = 0.85 + Math.sin(t * 2.2) * 0.15;
      glow.scale.setScalar((0.85 + open * 0.6) * pulse);
      atmosphere.scale.setScalar(3.4 + open * 1.6);
      orbits[0].rotation.y += dt * 0.15;
      orbits[1].rotation.y -= dt * 0.1;
      orbits.forEach((o) => o.scale.setScalar(1 + open * 0.5));
    },
  };
}
