// トップページの 3D の共通部分（乱数・ノイズ・日本語の札）
// ページ（DOM）に触らず three.js だけで作る（Web Worker でもページ本体でも同じように動く）
import * as THREE from "three";
import { makeCanvas } from "./canvas.js";

// 決まった乱数（同じ形を毎回作る）
export function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// 正規分布の乱数（ノイズの粒に使う）
export function gauss(r) {
  const u = Math.max(1e-7, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

// 3D の値ノイズ（形を作るときに CPU 側で使う）
export function makeNoise(seed) {
  const r = rng(seed);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const val = new Float32Array(256);
  for (let i = 0; i < 256; i++) val[i] = r() * 2 - 1;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a, b, t) => a + (b - a) * t;
  const h = (x, y, z) => val[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];
  return (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
    return lerp(
      lerp(lerp(h(xi, yi, zi), h(xi + 1, yi, zi), u), lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
      lerp(lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
      w
    );
  };
}

export const JP_FONT = '"Noto Sans JP","Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif';

// 文字の札（物体認識のラベルなど）
export function labelSprite(text, { color = "#ff7ad9", height = 0.16, bg = "rgba(8,10,24,0.72)" } = {}) {
  const fs = 44;
  const c0 = makeCanvas(8, 8).getContext("2d");
  c0.font = `700 ${fs}px ${JP_FONT}`;
  const w = Math.ceil(c0.measureText(text).width) + 36;
  const hgt = fs + 26;
  const c = makeCanvas(w, hgt);
  const g = c.getContext("2d");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, hgt);
  g.fillStyle = color;
  g.fillRect(0, 0, 8, hgt);
  g.font = `700 ${fs}px ${JP_FONT}`;
  g.textBaseline = "middle";
  g.fillStyle = "#fff";
  g.fillText(text, 22, hgt / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set((height * w) / hgt, height, 1);
  s.renderOrder = 20;
  return s;
}
