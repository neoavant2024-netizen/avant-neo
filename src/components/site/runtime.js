// トップ以外のページの動き
// 滑らかなスクロール・文字の出方・カーソルと吸い付くボタン・左下の区画の表示・大きな英字・案内ロボット
// 背景の 3D は描かない（ページを軽くし、文章を読みやすくするため）。ロボットだけは別の作業場（Web Worker）で描く。
import Lenis from "lenis";
import { createBigText } from "../home/bigtext.js";
import { createDirector } from "../home/bots/director.js";
import { hasFastGL } from "../home/gl-check.js";
import { PAGE_SCRIPTS } from "./robot-script.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ロボットを描く場所を開く。Web Worker で描けるならそちらで、無理ならページ本体で描く
async function openBots(canvas, o) {
  const workerOK = typeof Worker !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype;
  if (workerOK) {
    const worker = new Worker(new URL("../home/bots/worker.ts", import.meta.url));
    const off = canvas.transferControlToOffscreen();
    await new Promise((resolve, reject) => {
      worker.onmessage = (e) => {
        if (e.data.type === "ready") resolve();
        else if (e.data.type === "error") reject(new Error(e.data.message));
      };
      worker.onerror = (e) => reject(e instanceof Error ? e : new Error(e.message || "worker error"));
      worker.postMessage({ type: "init", canvas: off, ...o }, [off]);
    }).catch((e) => {
      worker.terminate();
      throw e;
    });
    return {
      frame: (list) => worker.postMessage({ type: "frame", list }),
      resize: (width, height) => worker.postMessage({ type: "resize", width, height }),
      dispose: () => worker.terminate(),
    };
  }
  const { createBots } = await import("../home/bots/scene.js");
  const bots = await createBots(canvas, o);
  let last = 0;
  return {
    frame(list) {
      const now = performance.now();
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      bots.render(now / 1000, dt, list);
    },
    resize: (w, h) => bots.resize(w, h),
    dispose() {},
  };
}

/** @param {string} page ページの名前（robot-script.js の PAGE_SCRIPTS のキー） */
export function start(page) {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ac = new AbortController();
  const on = (el, type, fn, opt) => el && el.addEventListener(type, fn, { ...opt, signal: ac.signal });
  const timers = new Set();
  const after = (ms, f) => {
    const id = setTimeout(() => {
      timers.delete(id);
      f();
    }, ms);
    timers.add(id);
  };
  let dead = false;
  let rafId = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = navigator.connection?.saveData === true;
  const body = document.body;
  const t0 = performance.now();

  // ---------- 滑らかなスクロール ----------
  const lenis = reduce ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });

  // ---------- 大きな英字（ページの最初の画面） ----------
  const bigEl = $("[data-big]");
  const big = !reduce && bigEl ? createBigText(bigEl, { video: saveData ? null : "/home/reel/big.mp4" }) : null;
  const hero = $(".page-hero");
  let heroVisible = true;
  bigEl?.classList.add("in");
  big?.start(t0 + 250);
  big?.play();

  // ---------- 文字を出す（最初の画面はすぐ、ほかは画面に入ったら） ----------
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        en.target.classList.add("in");
        io.unobserve(en.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.1 }
  );
  after(120, () => {
    for (const el of $$("[data-reveal]")) {
      if (hero?.contains(el)) el.classList.add("in");
      else io.observe(el);
    }
  });
  // 最初の画面が見えなくなったら、英字の中の映像を止める
  const heroIO = new IntersectionObserver(([en]) => {
    heroVisible = en.isIntersecting;
    if (heroVisible) big?.play();
    else big?.pause();
  });
  if (hero) heroIO.observe(hero);

  // ---------- ページ内のリンク・メニュー ----------
  for (const a of $$("a[href^='#']")) {
    on(a, "click", (e) => {
      const href = a.getAttribute("href");
      const target = href === "#top" ? 0 : $(href);
      if (target === null) return;
      e.preventDefault();
      body.classList.remove("menu");
      if (lenis) lenis.scrollTo(target, { duration: 1.4, offset: href === "#top" ? 0 : -90 });
      else if (target === 0) scrollTo(0, 0);
      else target.scrollIntoView();
    });
  }
  on($("[data-menu]"), "click", () => body.classList.toggle("menu"));
  for (const a of $$(".nav a")) on(a, "click", () => body.classList.remove("menu"));

  // ---------- カーソルと、吸い付くボタン ----------
  const cursor = $("#cursor");
  const dot = $(".dot", cursor);
  const ring = $(".ring", cursor);
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringPos = { ...mouse };
  on(window, "pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  for (const el of $$("a, button, .svc-fig, input, textarea")) {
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

  // ---------- 案内ロボット ----------
  // 画面の手前に透明な描画面を重ね、区画に合わせてロボットが歩いて案内する。
  // 動きを減らす設定・GPU のない環境では出さない。吹き出しと「押せる範囲」は HTML。
  const botsEl = $("#bots");
  const script = PAGE_SCRIPTS[page];
  let bots = null;
  let director = null;
  if (botsEl && script && !reduce && !new URLSearchParams(location.search).has("nobots") && hasFastGL()) {
    const canvas = document.createElement("canvas");
    canvas.className = "bots-gl";
    const ui = document.createElement("div");
    ui.className = "bots-ui";
    botsEl.append(canvas, ui);
    const small = innerWidth <= 900;
    openBots(canvas, { width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1, small })
      .then((api) => {
        if (dead) return api.dispose();
        bots = api;
        director = createDirector({ layer: ui, small, script, smallQuiet: true, onHover: (v) => cursor.classList.toggle("hover", v) });
      })
      .catch((e) => {
        console.error("案内ロボットを表示できませんでした", e);
        botsEl.textContent = "";
      });
  }

  // ---------- 左下の表示・大きな英字のずれ・絵の視差 ----------
  const sections = $$(".sec[data-name]");
  const secNo = $("[data-sec-no]");
  const secName = $("[data-sec-name]");
  const progEl = $("[data-progress]");
  const ghosts = $$(".ghost");
  const pars = $$("[data-par]");
  let shown = null;
  const total = $("[data-sec-total]");
  if (total) total.textContent = `/ ${String(sections.length).padStart(2, "0")}`;

  let last = performance.now();
  function loop(now) {
    if (dead) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    lenis?.raf(now);

    // --- 読む（レイアウトの読み取りはまとめて先に） ---
    const vh = innerHeight;
    const c = vh / 2;
    const Z = vh * 0.28;
    const rects = sections.map((s) => s.getBoundingClientRect());
    const ghostRects = ghosts.map((g) => g.parentElement.getBoundingClientRect());
    const parRects = pars.map((p) => p.parentElement.getBoundingClientRect());
    let best = null;
    let bestW = 0;
    sections.forEach((s, i) => {
      const r = rects[i];
      const w = smooth(-Z, Z, c - r.top) * smooth(-Z, Z, r.bottom - c);
      if (w > bestW) {
        bestW = w;
        best = s;
      }
    });
    // ページの最後まで来たら、最後の区画にする（短い区画が画面の真ん中に来ないため）
    const doc = document.documentElement;
    const maxY = Math.max(1, doc.scrollHeight - vh);
    if (scrollY >= maxY - 4 && sections.length) best = sections[sections.length - 1];

    // --- 書く ---
    if (heroVisible) big?.draw(now);
    if (director && bots && now - t0 > 900) {
      const list = director.update(dt, best?.dataset.name ?? "");
      if (list) bots.frame(list);
    }
    dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
    ringPos.x += (mouse.x - ringPos.x) * (1 - Math.exp(-dt * 14));
    ringPos.y += (mouse.y - ringPos.y) * (1 - Math.exp(-dt * 14));
    ring.style.transform = `translate(${ringPos.x}px, ${ringPos.y}px)`;

    if (!reduce) {
      ghosts.forEach((g, i) => {
        const r = ghostRects[i];
        const u = (c - r.top) / (r.height || 1);
        g.style.transform = `translateX(${(u - 0.5) * -10}vw)`;
      });
      pars.forEach((p, i) => {
        const r = parRects[i];
        const u = clamp((r.top + r.height / 2 - c) / vh, -1, 1);
        p.style.transform = `translate3d(0, ${(u * -6).toFixed(2)}%, 0) scale(1.14)`;
      });
    }

    if (progEl) progEl.style.transform = `scaleX(${clamp(scrollY / maxY)})`;
    if (best && best !== shown && secNo) {
      shown = best;
      secNo.textContent = String(sections.indexOf(best) + 1).padStart(2, "0");
      secName.textContent = best.dataset.name;
    }
  }
  rafId = requestAnimationFrame(loop);

  let rt = 0;
  on(window, "resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      big?.layout();
      bots?.resize(innerWidth, innerHeight);
    }, 120);
  });

  // 片付け（ページを離れるとき・開発中の再実行のとき）
  return () => {
    dead = true;
    ac.abort();
    clearTimeout(rt);
    cancelAnimationFrame(rafId);
    for (const id of timers) clearTimeout(id);
    io.disconnect();
    heroIO.disconnect();
    lenis?.destroy();
    big?.dispose();
    bigEl?.classList.remove("in");
    bots?.dispose();
    director?.dispose();
    if (botsEl) botsEl.textContent = "";
    body.classList.remove("menu");
  };
}
