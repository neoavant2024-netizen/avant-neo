// 案内ロボットだけを描く作業場（Web Worker）。トップ以外のページで使う（背景の 3D は描かない）
// ページから受け取る知らせ：
//   { type: "init", canvas, width, height, dpr, small }  描画面を受け取って準備する → { type: "ready" } / { type: "error", message }
//   { type: "frame", list }                              ロボットの位置と身ぶり（届いたコマだけ描く）
//   { type: "resize", width, height }
import { createBots } from "./scene.js";

type Bot = Record<string, number> | null;
type Bots = { render: (t: number, dt: number, list: Bot[]) => void; resize: (w: number, h: number) => void };
const ctx = self as unknown as {
  devicePixelRatio: number;
  postMessage: (m: unknown) => void;
  onmessage: ((e: MessageEvent) => void) | null;
};

let bots: Bots | null = null;
let latest: Bot[] | null = null;
let scheduled = false;
let last = 0;

const later = (f: (t: number) => void) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : setTimeout(() => f(performance.now()), 16));

// 受け取ったコマを 1 回だけ描く（ページが速く送ってきても、まとめて 1 回にする）
function draw(now: number) {
  scheduled = false;
  if (!bots || !latest) return;
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  last = now;
  bots.render(now / 1000, dt, latest);
  latest = null;
}

ctx.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    // 部品の中で画素の細かさ（devicePixelRatio）を読むため、Web Worker にも用意する
    ctx.devicePixelRatio = m.dpr;
    try {
      bots = (await createBots(m.canvas, m)) as unknown as Bots;
      ctx.postMessage({ type: "ready" });
    } catch (err) {
      ctx.postMessage({ type: "error", message: String(err instanceof Error ? err.message : err) });
    }
  } else if (m.type === "frame") {
    latest = m.list;
    if (!scheduled) {
      scheduled = true;
      later(draw);
    }
  } else if (m.type === "resize") {
    bots?.resize(m.width, m.height);
  }
};
