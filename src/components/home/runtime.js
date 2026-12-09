// トップページの動き
// 読み込み中の表示 → 滑らかなスクロール → 区画ごとに 3D の場面と置き場所を決めて描く
// 文字の出方（行ごと・英字の乱れ・数字の増加）、カーソル、吸い付くボタン、仕組みの表示
//
// 3D は通常、別の作業場（Web Worker）で描く。ページ本体は毎コマ「どの場面を・どこに・どれくらい」だけを送る。
// Web Worker で描けないブラウザではページ本体で描き、GPU のない環境（CPU だけで描く仕組みしかない）では静止画にする。
import Lenis from "lenis";
import { createDirector } from "./bots/director.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// GPU で WebGL2 が使えるか（CPU だけで描く代わりの仕組みしかない環境では、3D を出さない）
function hasFastGL() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

// 3D の舞台を開く。Web Worker で描けるならそちらで、無理ならページ本体で描く
async function openStage(canvas, opts, onProgress, onInfo) {
  const forceMain = new URLSearchParams(location.search).has("main3d");
  const workerOK = !forceMain && typeof Worker !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype;
  if (workerOK) {
    const worker = new Worker(new URL("./three/worker.ts", import.meta.url));
    const off = canvas.transferControlToOffscreen();
    let botsWait = null;
    const api = {
      mode: "worker",
      // view が null なら背景は描かない。bots は案内ロボット（無ければ送らない）
      frame: (view, cover, pointer, bots) => worker.postMessage({ type: "frame", view, cover, pointer, bots }),
      resize: (width, height) => worker.postMessage({ type: "resize", width, height }),
      setSys: (on) => worker.postMessage({ type: "sys", on }),
      // 手前の透明な描画面（案内ロボット用）も、同じ作業場で描く
      initBots: (c, o) =>
        new Promise((res, rej) => {
          botsWait = { res, rej };
          const off2 = c.transferControlToOffscreen();
          worker.postMessage({ type: "bots-init", canvas: off2, ...o }, [off2]);
        }),
      dispose: () => worker.terminate(),
    };
    return new Promise((resolve, reject) => {
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === "progress") onProgress(m.p, m.msg);
        else if (m.type === "ready") resolve(api);
        else if (m.type === "info") onInfo(m);
        else if (m.type === "error") reject(new Error(m.message));
        else if (m.type === "bots-ready") botsWait?.res();
        else if (m.type === "bots-error") botsWait?.rej(new Error(m.message));
      };
      worker.onerror = (e) => reject(e instanceof Error ? e : new Error(e.message || "worker error"));
      worker.postMessage({ type: "init", canvas: off, ...opts }, [off]);
    });
  }
  const { createStage } = await import("./three/stage.js");
  const stage = await createStage(canvas, opts, onProgress);
  let sys = false;
  let last = 0;
  let lastInfo = 0;
  let bots = null;
  return {
    mode: "main",
    frame(view, cover, pointer, list) {
      const now = performance.now();
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      if (bots && list) bots.render(now / 1000, dt, list);
      if (!view) return;
      stage.render(now / 1000, dt, view, cover, pointer);
      if (now - lastInfo > 200) {
        lastInfo = now;
        const info = { id: view.id, name: stage.stages[view.id].name, hud: stage.hudText(view.id) };
        if (sys) info.stats = stage.stats(view.id);
        onInfo(info);
      }
    },
    resize: (w, h) => {
      stage.resize(w, h);
      bots?.resize(w, h);
    },
    setSys: (on) => (sys = on),
    async initBots(c, o) {
      const { createBots } = await import("./bots/scene.js");
      bots = await createBots(c, o);
    },
    dispose: () => {},
  };
}

export function start() {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ac = new AbortController();
  const on = (el, type, fn, opt) => el.addEventListener(type, fn, { ...opt, signal: ac.signal });
  const rafs = new Set();
  const raf = (f) => {
    const id = requestAnimationFrame((t) => {
      rafs.delete(id);
      f(t);
    });
    rafs.add(id);
    return id;
  };
  const timers = new Set();
  const after = (ms, f) => {
    const id = setTimeout(() => {
      timers.delete(id);
      f();
    }, ms);
    timers.add(id);
  };
  let dead = false;
  let gl = null;
  let lenis = null;
  let io = null;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const body = document.body;

  body.classList.add("loading");
  scrollTo(0, 0);
  history.scrollRestoration = "manual";

  // ---------- 描画面 ----------
  const canvas = document.createElement("canvas");
  canvas.id = "gl";
  canvas.setAttribute("aria-hidden", "true");
  $("#gl-wrap").appendChild(canvas);
  const fast = hasFastGL();
  if (!fast) body.classList.add("still");

  // ---------- ファーストビュー：幕・流れるカード・大きな英字 ----------
  // 幕は 3D を隠す暗い面。スクロールで薄くなり、ヒーローを過ぎると見えなくなる（そのときカードと英字の映像を止める）
  const film = $("#hero-film");
  let filmVisible = true;
  let filmOpacity = -1; // 最初のコマで必ず反映させるため、ありえない値から始める
  const saveData = navigator.connection?.saveData === true;
  const reelEl = $(".reel");
  const reelVideos = [];
  // カードにマウスを乗せると、そのカードの映像が動く（細かく指せるマウスのときだけ。映像は乗せたときに初めて読み込む）
  if (!reduce && !saveData && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    for (const card of $$(".card[data-clip]")) {
      let v = null;
      on(card, "pointerenter", () => {
        card.classList.add("hover");
        if (!v) {
          v = document.createElement("video");
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
          v.setAttribute("aria-hidden", "true");
          v.src = `/home/reel/${card.dataset.clip}.mp4`;
          on(v, "playing", () => card.classList.contains("hover") && card.classList.add("play"));
          card.insertBefore(v, $("figcaption", card));
          reelVideos.push(v);
        }
        v.play().catch(() => {});
      });
      on(card, "pointerleave", () => {
        card.classList.remove("hover", "play");
        v?.pause();
      });
    }
  }

  // 大きな英字：文字の形で切り抜いた中に、映像と色のグラデーションを重ねて流す（描くのは 2D の描画面。30 コマ/秒まで）
  const big = $("[data-big]");
  const useBig = !reduce && !!big;
  let bigCv = null;
  let bigCtx = null;
  let bigOff = null;
  let bigOffCtx = null;
  let bigVid = null;
  let bigWords = [];
  let bigFont = "";
  let bigW = 0;
  let bigH = 0;
  let bigDpr = 1;
  let bigGrad = null;
  let bigLast = 0;
  let bigStart = Infinity; // 読み込みの幕が上がってから、左から右へ現れる
  let bigDrawn = false;
  if (useBig) {
    bigCv = document.createElement("canvas");
    bigCv.setAttribute("aria-hidden", "true");
    big.appendChild(bigCv);
    bigCtx = bigCv.getContext("2d");
    bigOff = document.createElement("canvas");
    bigOffCtx = bigOff.getContext("2d");
    if (!saveData) {
      bigVid = document.createElement("video");
      bigVid.muted = true;
      bigVid.loop = true;
      bigVid.playsInline = true;
      bigVid.preload = "auto";
      bigVid.src = "/home/reel/big.mp4";
    }
    big.classList.add("live");
    layoutBig();
    document.fonts?.ready.then(() => !dead && layoutBig());
  }
  function layoutBig() {
    if (!bigCtx) return;
    const r = big.getBoundingClientRect();
    const cs = getComputedStyle(big);
    const fs = parseFloat(cs.fontSize);
    const pad = Math.round(fs * 0.3);
    bigW = Math.ceil(r.width + pad * 2);
    bigH = Math.ceil(r.height + pad * 2);
    bigDpr = Math.min(2, devicePixelRatio || 1);
    bigCv.width = Math.round(bigW * bigDpr);
    bigCv.height = Math.round(bigH * bigDpr);
    Object.assign(bigCv.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${bigW}px`, height: `${bigH}px` });
    // 中身（映像＋グラデーション）は半分の細かさで十分
    bigOff.width = Math.max(1, Math.round(bigW * bigDpr * 0.5));
    bigOff.height = Math.max(1, Math.round(bigH * bigDpr * 0.5));
    const g = bigOffCtx.createLinearGradient(0, 0, bigOff.width, bigOff.height * 0.6);
    g.addColorStop(0, "#1b8ea3");
    g.addColorStop(0.35, "#3f4fb8");
    g.addColorStop(0.65, "#6a3fb0");
    g.addColorStop(1, "#a8448f");
    bigGrad = g;
    bigFont = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    bigCtx.font = bigFont;
    if ("letterSpacing" in bigCtx) bigCtx.letterSpacing = cs.letterSpacing;
    const capH = bigCtx.measureText("H").actualBoundingBoxAscent || fs * 0.7;
    bigWords = $$(".w", big).map((w) => {
      const q = w.getBoundingClientRect();
      const text = w.textContent;
      const mw = bigCtx.measureText(text).width || 1;
      return { text, x: q.left - r.left + pad, y: q.top - r.top + pad + q.height / 2 + capH / 2, sx: q.width / mw };
    });
    bigDrawn = false;
  }
  function drawBig(now) {
    if (!bigCtx || !bigWords.length) return;
    const rv = clamp((now - bigStart) / 1700);
    if (rv <= 0) return;
    const playing = bigVid && bigVid.readyState >= 2 && !bigVid.paused;
    // 現れ終わって映像も止まっているなら、描き直さない
    if (rv >= 1 && !playing && bigDrawn) return;
    if (now - bigLast < 33 && rv >= 1) return;
    bigLast = now;
    bigDrawn = rv >= 1;
    // 中身：グラデーションの上に映像を「スクリーン」で重ね、映像の明るい光だけが浮かぶようにする
    const ow = bigOff.width;
    const oh = bigOff.height;
    bigOffCtx.globalCompositeOperation = "source-over";
    bigOffCtx.fillStyle = bigGrad;
    bigOffCtx.fillRect(0, 0, ow, oh);
    if (bigVid && bigVid.readyState >= 2) {
      const vw = bigVid.videoWidth || 16;
      const vh = bigVid.videoHeight || 9;
      const k = Math.max(ow / vw, oh / vh);
      bigOffCtx.globalCompositeOperation = "screen";
      bigOffCtx.drawImage(bigVid, (ow - vw * k) / 2, (oh - vh * k) / 2, vw * k, vh * k);
    }
    // 文字の形で切り抜く（左から右へ現れる）
    const e = 1 - Math.pow(1 - rv, 3);
    const ctx = bigCtx;
    ctx.setTransform(bigDpr, 0, 0, bigDpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, bigW, bigH);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, bigW * e, bigH);
    ctx.clip();
    ctx.font = bigFont;
    ctx.fillStyle = "#fff";
    for (const w of bigWords) {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.scale(w.sx, 1);
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(bigOff, 0, 0, bigW, bigH);
    ctx.restore();
  }

  // ---------- 読み込み中の表示 ----------
  const barEl = $("[data-bar]");
  const statusEl = $("[data-status]");
  let loadTarget = fast ? 0.04 : 1;
  let loadShown = 0;
  let loading = true;
  const loadTick = () => {
    if (!loading) return;
    loadShown += (loadTarget - loadShown) * (fast ? 0.08 : 0.2);
    if (loadTarget >= 1 && loadShown > 0.995) loadShown = 1;
    barEl.style.transform = `scaleX(${loadShown})`;
    raf(loadTick);
  };
  loadTick();
  const waitShown = () =>
    new Promise((r) => {
      const f = () => (dead || loadShown >= 1 ? r() : raf(f));
      f();
    });

  // ---------- オープニング ----------
  // 散らばった光の点が集まってロゴになり、明朝体のコピーが出る（約 3 秒）。押すと飛ばせる。
  // 同じタブで 2 回目からと、動きを減らす設定のときは、ロゴと読み込みの線だけを出す。
  const loaderEl = $("#loader");
  let firstVisit = false;
  try {
    firstVisit = !reduce && !sessionStorage.getItem("avant-op");
    sessionStorage.setItem("avant-op", "1");
  } catch {}
  let skipped = false;
  let onSkip = () => {};
  const skipP = new Promise((r) => (onSkip = r));
  const skip = () => {
    if (skipped || !loading) return;
    skipped = true;
    onSkip();
  };
  on(loaderEl, "pointerdown", skip);
  on(window, "keydown", (e) => (e.key === "Escape" || e.key === "Enter" || e.key === " ") && skip());
  const openingP = firstVisit ? playOpening() : Promise.resolve();
  if (!firstVisit) loaderEl.classList.add("quick", "mark-on");

  function playOpening() {
    const cv = $(".op-dots", loaderEl);
    const ctx = cv.getContext("2d");
    const W = innerWidth;
    const H = innerHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // ロゴの形（40×40 の図の座標）の上に点を並べる。行き先はページに置いたロゴと同じ位置
    const mr = $(".loader-mark .mark", loaderEl).getBoundingClientRect();
    const k = mr.width / 40;
    const pts = [];
    const add = (x, y, tone) => {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.max(W, H) * (0.35 + Math.random() * 0.45);
      pts.push({
        tx: mr.left + x * k,
        ty: mr.top + y * k,
        sx: W / 2 + Math.cos(a) * rr * (W / Math.max(W, H)),
        sy: H / 2 + Math.sin(a) * rr * (H / Math.max(W, H)),
        d: Math.random() * 0.4,
        tone,
      });
    };
    const tone = () => (Math.random() < 0.14 ? 2 : Math.random() < 0.32 ? 1 : 0);
    const jit = () => (Math.random() - 0.5) * 0.9;
    const n = Math.round(clamp(mr.width / 120, 0.7, 1.3) * 1500);
    for (let i = 0; i < n * 0.62; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 17 + jit();
      add(20 + Math.cos(a) * r, 20 + Math.sin(a) * r, tone());
    }
    const seg = (x1, y1, x2, y2, m) => {
      for (let i = 0; i < m; i++) {
        const t = Math.random();
        add(x1 + (x2 - x1) * t + jit(), y1 + (y2 - y1) * t + jit(), tone());
      }
    };
    seg(11, 29, 20, 10, n * 0.14);
    seg(20, 10, 29, 29, n * 0.14);
    seg(14.6, 22, 25.4, 22, n * 0.07);
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 2.4;
      add(20 + Math.cos(a) * r, 10 + Math.sin(a) * r, 1);
    }
    const COLORS = ["#eef1f8", "#22d3ee", "#8b5cf6"];
    const ease = (u) => (u < 0.5 ? 16 * u ** 5 : 1 - (-2 * u + 2) ** 5 / 2);
    const t0 = performance.now();
    return new Promise((resolve) => {
      let markOn = false;
      let copyOn = false;
      const tick = (now) => {
        if (dead) return resolve();
        const t = (now - t0) / 1000;
        if (skipped) {
          ctx.clearRect(0, 0, W, H);
          loaderEl.classList.add("mark-on", "copy-on");
          return resolve();
        }
        ctx.clearRect(0, 0, W, H);
        const show = smooth(0, 0.3, t) * (1 - smooth(1.6, 2.15, t));
        for (let c = 0; c < 3; c++) {
          ctx.fillStyle = COLORS[c];
          for (const p of pts) {
            if (p.tone !== c) continue;
            const u = clamp((t - 0.1 - p.d) / 1.25);
            const e = ease(u);
            ctx.globalAlpha = show * (0.55 + 0.45 * e);
            const sz = c === 0 ? 1.7 : 2;
            ctx.fillRect(p.sx + (p.tx - p.sx) * e - sz / 2, p.sy + (p.ty - p.sy) * e - sz / 2, sz, sz);
          }
        }
        ctx.globalAlpha = 1;
        if (!markOn && t > 1.55) {
          markOn = true;
          loaderEl.classList.add("mark-on");
        }
        if (!copyOn && t > 1.8) {
          copyOn = true;
          loaderEl.classList.add("copy-on");
        }
        if (t < 2.2) raf(tick);
        else ctx.clearRect(0, 0, W, H);
      };
      raf(tick);
      after(3100, resolve);
      skipP.then(resolve);
    });
  }

  // ---------- 区画ごとの 3D の置き方 ----------
  const sections = $$(".sec[data-stage]").map((el) => {
    const n = (k, d) => (el.dataset[k] !== undefined ? Number(el.dataset[k]) : d);
    const [o0, o1] = (el.dataset.open ?? "0,0").split(",").map(Number);
    return {
      el,
      stage: el.dataset.stage,
      name: el.dataset.name,
      x: n("x", 0), xm: n("xm", 0),
      y: n("y", 0), ym: n("ym", 0),
      dim: n("dim", 1), dimm: n("dimm", 0.5),
      zoom: n("zoom", 1), zoomm: n("zoomm", 1.2),
      o0, o1,
    };
  });
  const secNo = $("[data-sec-no]");
  const secName = $("[data-sec-name]");
  const progEl = $("[data-progress]");
  const stageNameEl = $("[data-stage-name]");
  const stageHudEl = $("[data-stage-hud]");
  const marquee = $("[data-marquee]");
  const marqueeHTML = marquee.innerHTML;
  marquee.innerHTML += marqueeHTML; // 2 周ぶん並べて、つなぎ目なく流す
  const ghosts = $$(".ghost");
  const sysFields = Object.fromEntries($$("[data-s]").map((el) => [el.dataset.s, el]));
  const fmt = (n) => Number(n).toLocaleString();

  const onInfo = (m) => {
    stageNameEl.textContent = m.name;
    stageHudEl.textContent = m.hud;
    const s = m.stats;
    if (!s) return;
    sysFields.api.textContent = `${s.api}（解像度 ${s.dpr} 倍）`;
    sysFields.thread.textContent = gl?.mode === "worker" ? "ページとは別の作業場（Web Worker）" : "ページ本体";
    sysFields.gpu.textContent = s.gpu;
    sysFields.fps.textContent = `${s.fps} 回`;
    sysFields.name.textContent = s.name;
    sysFields.points.textContent = fmt(s.points);
    sysFields.lines.textContent = fmt(s.lines);
    sysFields.triangles.textContent = fmt(s.triangles);
    sysFields.calls.textContent = `${fmt(s.calls)} 回`;
    sysFields.programs.textContent = `${fmt(s.programs)} 本`;
  };

  // ---------- 文字の出方 ----------
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/_-<>";
  function scramble(el) {
    if (el.dataset.done) return;
    el.dataset.done = "1";
    const text = el.textContent;
    const t0 = performance.now();
    const D = 900;
    const tick = (now) => {
      const k = clamp((now - t0) / D);
      let out = "";
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === " " || c === "—" || c === "/" || i / text.length < k * 1.15 - 0.15) out += c;
        else out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      el.textContent = out;
      if (k < 1) raf(tick);
      else el.textContent = text;
    };
    raf(tick);
  }
  function countUp(el) {
    const to = Number(el.dataset.count);
    const group = el.dataset.group !== "0";
    const t0 = performance.now();
    const D = 1800;
    const tick = (now) => {
      const k = clamp((now - t0) / D);
      const e = 1 - Math.pow(2, -10 * k);
      const v = Math.round(to * e);
      el.textContent = group ? v.toLocaleString() : String(v);
      if (k < 1) raf(tick);
    };
    raf(tick);
  }

  // ---------- 3D を開く（読み込み中の表示と並行） ----------
  const opts = { width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1, small: innerWidth <= 900 };
  let readyAt = 0;
  const stagePromise = fast
    ? openStage(
        canvas,
        opts,
        (p, msg) => {
          loadTarget = 0.05 + p * 0.95;
          statusEl.textContent = msg;
        },
        onInfo
      )
        .then((api) => {
          if (dead) return api.dispose();
          gl = api;
          readyAt = performance.now();
          if (body.classList.contains("sys")) gl.setSys(true);
          initBots();
        })
        .catch((e) => {
          console.error("3D を表示できませんでした", e);
          body.classList.add("still");
        })
    : Promise.resolve();

  // ---------- 案内ロボット ----------
  // 画面の手前に透明な描画面を重ね、区画に合わせてロボットが歩いて案内する（描くのは背景と同じ作業場）。
  // 動きを減らす設定・GPU のない環境では出さない。吹き出しと「押せる範囲」は HTML。
  const botsEl = $("#bots");
  const useBots = !reduce && !new URLSearchParams(location.search).has("nobots") && !!botsEl;
  let director = null;
  let botsReady = false;
  let botsCanvas = null;
  function initBots() {
    if (!useBots || !gl?.initBots) return;
    botsCanvas = document.createElement("canvas");
    botsCanvas.className = "bots-gl";
    const ui = document.createElement("div");
    ui.className = "bots-ui";
    botsEl.append(botsCanvas, ui);
    gl.initBots(botsCanvas, { width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1, small: innerWidth <= 900 })
      .then(() => {
        if (dead) return;
        botsReady = true;
        director = createDirector({ layer: ui, small: innerWidth <= 900, onHover: (v) => cursor.classList.toggle("hover", v) });
      })
      .catch((e) => {
        console.error("案内ロボットを表示できませんでした", e);
        botsEl.textContent = "";
      });
  }

  async function run() {
    // 3D の準備を待つ（長くかかっても 15 秒で先へ進み、3D は準備ができしだい出す）
    const ready = Promise.race([stagePromise, new Promise((r) => after(15000, r))]).then(async () => {
      if (dead) return;
      loadTarget = 1;
      statusEl.textContent = "準備ができました";
      await waitShown();
      await new Promise((r) => after(250, r));
    });
    await Promise.race([Promise.all([ready, openingP]), skipP]);
    if (dead) return;
    loading = false;
    loaderEl.classList.add("done");
    body.classList.remove("loading");
    introStart = performance.now();
    bigStart = introStart + 450;
    big?.classList.add("in");
    // ヒーローの文字は、画面の下のほうにあっても幕が上がったら出す
    after(350, () => $$(".hero [data-reveal]").forEach((el) => el.classList.add("in")));
    bigVid?.play().catch(() => {}); // 自動再生できないときは、グラデーションだけで見せる

    // ---------- 滑らかなスクロール ----------
    lenis = reduce ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    lenis?.on("scroll", (e) => (scrollVel = e.velocity));
    window.__home = { lenis, get mode() { return gl?.mode ?? (fast ? "pending" : "still"); } };

    // ---------- 文字を出す（ヒーローは読み込みの幕が上がってから） ----------
    io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const el = en.target;
          el.classList.add("in");
          if (el.matches("[data-scramble]")) scramble(el);
          $$("[data-scramble]", el).forEach(scramble);
          $$("[data-count]", el).forEach(countUp);
          io.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
    );
    after(350, () => $$("[data-reveal]").forEach((el) => io.observe(el)));
    raf(loop);
  }
  run();

  // ---------- ページ内のリンク・メニュー・サービスの開閉 ----------
  for (const a of $$("[data-link]")) {
    on(a, "click", (e) => {
      const href = a.getAttribute("href");
      if (!href?.startsWith("#")) return;
      e.preventDefault();
      body.classList.remove("menu");
      const target = href === "#top" ? 0 : $(href);
      if (lenis) lenis.scrollTo(target, { duration: 1.6, offset: href === "#top" ? 0 : -40 });
      else target === 0 ? scrollTo(0, 0) : target.scrollIntoView();
    });
  }
  on($("[data-menu]"), "click", () => body.classList.toggle("menu"));
  for (const b of $$("[data-acc]")) {
    on(b, "click", () => {
      const item = b.closest(".svc-item");
      item.classList.toggle("open");
      b.setAttribute("aria-expanded", item.classList.contains("open") ? "true" : "false");
    });
  }

  // ---------- カーソルと、吸い付くボタン ----------
  const cursor = $("#cursor");
  const dot = $(".dot", cursor);
  const ring = $(".ring", cursor);
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringPos = { ...mouse };
  const pointer = { ndc: { x: 0, y: 0 }, strength: 0, active: false };
  let lastMove = -1e9;
  on(window, "pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    pointer.ndc.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.ndc.y = -(e.clientY / innerHeight) * 2 + 1;
    lastMove = performance.now();
  });
  on(document, "pointerleave", () => (lastMove = -1e9));
  for (const el of $$("a, button, .card")) {
    on(el, "pointerenter", () => cursor.classList.add("hover"));
    on(el, "pointerleave", () => cursor.classList.remove("hover"));
  }
  for (const el of $$(".magnetic")) {
    on(el, "pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${dx * 0.22}px, ${dy * 0.32}px)`;
    });
    on(el, "pointerleave", () => {
      el.style.transition = "transform .7s cubic-bezier(.19,1,.22,1)";
      el.style.transform = "";
      after(700, () => (el.style.transition = ""));
    });
  }

  // ---------- 仕組みの表示 ----------
  on($("[data-sys]"), "click", () => {
    body.classList.toggle("sys");
    gl?.setSys(body.classList.contains("sys"));
  });

  // ---------- 毎コマの処理 ----------
  const smoothed = {};
  let lastView = { id: "a", x: 0.2, y: 0, open: 0, dim: 1, zoom: 1 };
  let marqueeX = 0;
  let scrollVel = 0;
  let shownSec = "";
  let introStart = performance.now();
  let last = performance.now();

  function loop(now) {
    if (dead) return;
    raf(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    lenis?.raf(now);

    // --- 読む（レイアウトの読み取りはまとめて先に） ---
    const vh = innerHeight;
    const c = vh / 2;
    const Z = vh * 0.28;
    const mobile = innerWidth <= 900;
    const per = {};
    const order = [];
    let best = null;
    let bestW = 0;
    const rects = sections.map((s) => s.el.getBoundingClientRect());
    const ghostRects = ghosts.map((g) => g.parentElement.getBoundingClientRect());
    sections.forEach((s, i) => {
      const r = rects[i];
      const w = smooth(-Z, Z, c - r.top) * smooth(-Z, Z, r.bottom - c);
      if (w <= 0.0005) return;
      const u = clamp((c - r.top) / r.height);
      const open = lerp(s.o0, s.o1, smooth(0.12, 0.88, u));
      let p = per[s.stage];
      if (!p) {
        p = per[s.stage] = { id: s.stage, w: 0, x: 0, y: 0, open: 0, dim: 0, zoom: 0 };
        order.push(s.stage);
      }
      p.w += w;
      p.x += w * (mobile ? s.xm : s.x);
      p.y += w * (mobile ? s.ym : s.y);
      p.open += w * open;
      p.dim += w * (mobile ? s.dimm : s.dim);
      p.zoom += w * (mobile ? s.zoomm : s.zoom);
      if (w > bestW) {
        bestW = w;
        best = s;
      }
    });
    for (const id of order) {
      const p = per[id];
      p.x /= p.w; p.y /= p.w; p.open /= p.w; p.dim /= p.w; p.zoom /= p.w;
    }

    // --- 場面を決める：2 つの場面にまたがるときは、ノイズで崩して切り替える ---
    let view = lastView;
    let cover = 0;
    if (order.length) {
      const from = per[order[0]];
      const to = per[order[order.length - 1]];
      const mix = from === to ? 0 : to.w / (from.w + to.w);
      const target = mix < 0.5 ? from : to;
      cover = from === to ? 0 : mix < 0.5 ? mix * 2 : (1 - mix) * 2;
      let sm = smoothed[target.id];
      const k = 1 - Math.exp(-dt * 7);
      if (!sm || target.id !== lastView.id) sm = smoothed[target.id] = { ...target };
      else for (const key of ["x", "y", "open", "dim", "zoom"]) sm[key] += (target[key] - sm[key]) * k;
      view = { id: target.id, x: sm.x, y: sm.y, open: sm.open, dim: sm.dim, zoom: sm.zoom };
      lastView = view;
    }
    // 最初の登場：神経網が外から集まって形になり、崩れた模様の中から現れる
    const intro = clamp((now - Math.max(introStart, readyAt)) / 2600);
    const introE = 1 - Math.pow(1 - intro, 3);
    if (view.id === "a") view = { ...view, open: lerp(1, view.open, introE) };
    cover = Math.max(cover, 1 - smooth(0, 0.55, intro));

    // --- マウスの強さ（動かしてから 2.5 秒で弱まる） ---
    pointer.active = now - lastMove < 2500;
    pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * (1 - Math.exp(-dt * 4));

    // --- ファーストビューの幕：1 画面ぶんスクロールするあいだに薄くなって 3D に替わる ---
    const fk = clamp(scrollY / (vh * 0.85));
    const fo = 1 - smooth(0.08, 1, fk);
    if (fo !== filmOpacity) {
      filmOpacity = fo;
      film.style.opacity = fo.toFixed(3);
      body.classList.toggle("film", fo > 0.5);
      const vis = fo > 0.002;
      if (vis !== filmVisible) {
        filmVisible = vis;
        film.classList.toggle("gone", !vis);
        reelEl?.classList.toggle("paused", !vis);
        if (bigVid && !loading) vis ? bigVid.play().catch(() => {}) : bigVid.pause();
      }
    }
    if (filmVisible) drawBig(now);

    // --- 書く（映像で 3D が完全に隠れている間は、登場の動きを終えたら描くのを休む） ---
    const hidden3D = filmOpacity >= 0.999 && intro >= 1 && !body.classList.contains("sys");
    // 案内ロボット：読み込みの幕が上がって 1 秒たってから登場
    const bots = director && botsReady && now - introStart > 1000 ? director.update(dt, best?.name ?? "") : null;
    if (!hidden3D || bots) gl?.frame(hidden3D ? null : view, cover, pointer, bots ?? undefined);

    dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
    ringPos.x += (mouse.x - ringPos.x) * (1 - Math.exp(-dt * 14));
    ringPos.y += (mouse.y - ringPos.y) * (1 - Math.exp(-dt * 14));
    ring.style.transform = `translate(${ringPos.x}px, ${ringPos.y}px)`;

    // キーワードの帯：時間で流れ、スクロールの勢いで速くなり、少し傾く
    const v = clamp(scrollVel, -60, 60);
    marqueeX -= dt * (60 + Math.abs(v) * 14);
    const half = marquee.scrollWidth / 2 || 1;
    if (-marqueeX > half) marqueeX += half;
    marquee.style.transform = `translateX(${marqueeX}px) skewX(${-v * 0.25}deg)`;
    scrollVel *= 0.9;

    // 大きな英字は、スクロールに合わせて横にゆっくりずれる
    ghosts.forEach((g, i) => {
      const r = ghostRects[i];
      const u = (c - r.top) / (r.height || 1);
      g.style.transform = `translateX(${(u - 0.5) * -12}vw)`;
    });

    // 左下の表示
    const doc = document.documentElement;
    const prog = clamp(scrollY / Math.max(1, doc.scrollHeight - vh));
    progEl.style.transform = `scaleX(${prog})`;
    if (best && best.name !== shownSec) {
      shownSec = best.name;
      secNo.textContent = String(sections.indexOf(best) + 1).padStart(2, "0");
      secName.textContent = best.name;
    }
  }

  let rt = 0;
  on(window, "resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      gl?.resize(innerWidth, innerHeight);
      layoutBig();
    }, 120);
  });

  // 片付け（ページを離れるとき・開発中の再実行のとき）
  return () => {
    dead = true;
    loading = false;
    ac.abort();
    clearTimeout(rt);
    for (const id of rafs) cancelAnimationFrame(id);
    for (const id of timers) clearTimeout(id);
    io?.disconnect();
    lenis?.destroy();
    gl?.dispose();
    canvas.remove();
    director?.dispose();
    if (botsEl) botsEl.textContent = "";
    for (const v of [bigVid, ...reelVideos]) {
      if (!v) continue;
      v.pause();
      v.removeAttribute("src");
      v.load();
      v.remove();
    }
    bigCv?.remove();
    big?.classList.remove("live", "in");
    for (const c of $$(".card")) c.classList.remove("hover", "play");
    reelEl?.classList.remove("paused");
    loaderEl.classList.remove("quick", "mark-on", "copy-on", "done");
    film.classList.remove("gone");
    film.style.opacity = "";
    marquee.innerHTML = marqueeHTML;
    body.classList.remove("loading", "still", "sys", "menu", "film");
  };
}
