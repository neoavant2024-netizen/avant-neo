// トップページの 3D を、ページ本体とは別の作業場（Web Worker）で描くための入口
// 初めて表示するときの準備（シェーダーの用意）が重くても、ページのスクロールや操作は止まらない。
//
// ページから受け取るもの
//   { type: "init", canvas, width, height, dpr, small }  描画面（OffscreenCanvas）と画面の大きさ
//   { type: "frame", view, cover, pointer, bots }         毎コマの置き方（ページのスクロールから決めた値）
//                                                          view が null のときは背景を描かない（映像で隠れている間）
//                                                          bots は案内ロボットの位置と身ぶり（無いときは描かない）
//   { type: "bots-init", canvas, width, height, dpr, small } 手前の透明な描画面（案内ロボット用）
//   { type: "resize", width, height }
//   { type: "sys", on }                                    「このサイトの仕組み」を開いているか
// ページへ返すもの
//   { type: "progress", p, msg } / { type: "ready" } / { type: "info", ... } / { type: "error", message }
//   { type: "bots-ready" } / { type: "bots-error", message }
import { createStage } from "./stage.js";
import { createBots } from "../bots/scene.js";

type View = { id: string; x: number; y: number; open: number; dim: number; zoom: number };
type Pointer = { ndc: { x: number; y: number }; strength: number; active: boolean };
type Bot = Record<string, number> | null;
type Frame = { view: View | null; cover: number; pointer: Pointer; bots?: Bot[] };
type Bots = { render: (t: number, dt: number, list: Bot[]) => void; resize: (w: number, h: number) => void };
// 舞台（stage.js）のうち、ここで使う部分
type Stage = {
  render: (time: number, dt: number, view: View, cover: number, pointer: Pointer) => void;
  resize: (w: number, h: number) => void;
  stats: (id: string) => unknown;
  hudText: (id: string) => string;
  stages: Record<string, { name: string }>;
};
const ctx = self as unknown as {
  devicePixelRatio: number;
  postMessage: (m: unknown) => void;
  onmessage: ((e: MessageEvent) => void) | null;
};

let stage: Stage | null = null;
let bots: Bots | null = null;
let latest: Frame | null = null; // 最後に受け取ったコマの値
let scheduled = false;
let last = 0;
let sys = false;
let lastInfo = 0;

const later = (f: (t: number) => void) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : setTimeout(() => f(performance.now()), 16));

// 受け取ったコマを 1 回だけ描く（ページが速く送ってきても、まとめて 1 回にする）
function draw(now: number) {
  scheduled = false;
  if (!stage || !latest) return;
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  last = now;
  const { view, cover, pointer } = latest;
  if (bots && latest.bots) bots.render(now / 1000, dt, latest.bots);
  latest = { ...latest, bots: undefined }; // ロボットは届いたコマだけ動かす
  if (!view) return;
  stage.render(now / 1000, dt, view, cover, pointer);
  if (now - lastInfo > 200) {
    lastInfo = now;
    const info: Record<string, unknown> = { type: "info", id: view.id, name: stage.stages[view.id].name, hud: stage.hudText(view.id) };
    if (sys) info.stats = stage.stats(view.id);
    ctx.postMessage(info);
  }
}

ctx.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    // 部品の中で画素の細かさ（devicePixelRatio）を読むため、Web Worker にも用意する
    ctx.devicePixelRatio = m.dpr;
    try {
      stage = (await createStage(m.canvas, m, (p: number, msg: string) => ctx.postMessage({ type: "progress", p, msg }))) as unknown as Stage;
      ctx.postMessage({ type: "ready" });
    } catch (err) {
      ctx.postMessage({ type: "error", message: String(err instanceof Error ? err.message : err) });
    }
  } else if (m.type === "frame") {
    latest = m;
    if (!scheduled) {
      scheduled = true;
      later(draw);
    }
  } else if (m.type === "bots-init") {
    try {
      bots = (await createBots(m.canvas, m)) as unknown as Bots;
      ctx.postMessage({ type: "bots-ready" });
    } catch (err) {
      ctx.postMessage({ type: "bots-error", message: String(err instanceof Error ? err.message : err) });
    }
  } else if (m.type === "resize") {
    stage?.resize(m.width, m.height);
    bots?.resize(m.width, m.height);
  } else if (m.type === "sys") {
    sys = m.on;
  }
};
