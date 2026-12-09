// トップページの 3D の共通部分：照明・映り込み・光の粒・回路の模様
// どの部品もページ（DOM）に触らず three.js だけで作る（Web Worker でもページ本体でも同じように動く）
import * as THREE from "three";
import { makeCanvas } from "./canvas.js";

export const CYAN = new THREE.Color(0x22d3ee);
export const VIOLET = new THREE.Color(0x8b5cf6);

// 金属やガラスに映り込む周りの景色：暗い空に、白・シアン・バイオレットの照明板と、細い光の輪
export function makeEnv(renderer) {
  const env = new THREE.Scene();
  const sky = new THREE.SphereGeometry(20, 48, 24);
  const pos = sky.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0x2a3350);
  const bottom = new THREE.Color(0x020308);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.pow((pos.getY(i) / 20 + 1) / 2, 1.8);
    c.copy(bottom).lerp(top, t);
    col.set([c.r, c.g, c.b], i * 3);
  }
  sky.setAttribute("color", new THREE.BufferAttribute(col, 3));
  env.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (color, power, p, w, h) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    );
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(0xffffff, 8, [0, 10, 4], 9, 3); // 上の白い主照明
  panel(0x22d3ee, 7, [-11, 1, -2], 3, 10); // 左：シアン
  panel(0x8b5cf6, 7, [11, -1, -2], 3, 10); // 右：バイオレット
  panel(0xdfe8ff, 3, [0, 0.5, 12], 16, 0.8); // 正面：細い帯（金属に一本線の光）
  panel(0xff5fd2, 2.2, [6, -8, 6], 5, 2); // 右下：わずかな桃色（玉虫色の深み）
  // 水平の細い光の輪（金属のふちに走る線の映り込み）
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(14, 0.12, 8, 120),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfd8ff).multiplyScalar(3) })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 2;
  env.add(ring);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02, 0.1, 100, { size: 256 });
  pmrem.dispose();
  return rt.texture;
}

// 中心が明るく外へ消えていく丸い光
export function radialTexture(stops, size = 128) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function glowSprite(scale, stops) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: radialTexture(
        stops ?? [
          [0, "rgba(255,255,255,1)"],
          [0.2, "rgba(140,235,255,0.8)"],
          [0.5, "rgba(139,92,246,0.25)"],
          [1, "rgba(139,92,246,0)"],
        ]
      ),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  s.scale.setScalar(scale);
  return s;
}

// 3D の揺らぎ（シンプレックス・ノイズ。Stefan Gustavson / Ashima Arts、MIT ライセンス）
export const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

// 回路の模様（白い線と丸い端子）を描く。mask として使い、色は材質の側で付ける
// mode "radial": 中心の四角から外へ向かう配線（チップの表面）
// mode "board": 中央の四角の外側から、さらに外へ放射状に伸びる配線（基板）
export function circuitCanvas(size, { mode = "radial", seed = 1, lines = 90, inner = 0.12, outer = 0.48, width = 2 } = {}) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "#fff";
  g.fillStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  const cx = size / 2;
  const step = size / 128;
  for (let k = 0; k < lines; k++) {
    // 四角の辺の上の出発点
    const side = Math.floor(rnd() * 4);
    const along = (rnd() * 2 - 1) * inner * size;
    const start = inner * size;
    let x, y, dx, dy;
    if (side === 0) { x = cx + along; y = cx - start; dx = 0; dy = -1; }
    else if (side === 1) { x = cx + start; y = cx + along; dx = 1; dy = 0; }
    else if (side === 2) { x = cx + along; y = cx + start; dx = 0; dy = 1; }
    else { x = cx - start; y = cx + along; dx = -1; dy = 0; }
    x = Math.round(x / step) * step;
    y = Math.round(y / step) * step;
    g.lineWidth = width * (rnd() < 0.2 ? 1.8 : 1);
    g.beginPath();
    g.moveTo(x, y);
    const maxR = (outer * (0.55 + rnd() * 0.45)) * size;
    let guard = 0;
    while (Math.max(Math.abs(x - cx), Math.abs(y - cx)) < maxR && guard++ < 40) {
      const len = step * (4 + Math.floor(rnd() * 14));
      // まっすぐ外へ、ときどき 45 度に曲がる
      if (rnd() < 0.35) {
        const bend = rnd() < 0.5 ? 1 : -1;
        const ndx = dx === 0 ? bend : dx;
        const ndy = dy === 0 ? bend : dy;
        x += ndx * len * 0.5;
        y += ndy * len * 0.5;
      } else {
        x += dx * len;
        y += dy * len;
      }
      g.lineTo(x, y);
    }
    g.stroke();
    g.beginPath();
    g.arc(x, y, width * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  if (mode === "radial") {
    // 中心の核：二重の四角
    g.lineWidth = width * 1.6;
    const r1 = inner * size;
    g.strokeRect(cx - r1, cx - r1, r1 * 2, r1 * 2);
    const r2 = r1 * 0.62;
    g.fillRect(cx - r2, cx - r2, r2 * 2, r2 * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}
