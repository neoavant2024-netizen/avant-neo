// 大きな英字：文字の形で切り抜いた中に、映像と色のグラデーションを重ねて流す（トップとほかのページで共通）
// 描くのは 2D の描画面。30 コマ/秒まで。start() を呼ぶと左から右へ現れる。
// el の中の .w（単語）ごとに位置と幅を測り、同じ場所に描く（HTML の文字は透明にして、検索エンジン用に残す）。

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * @param {HTMLElement} el [data-big] の要素
 * @param {{ video?: string | null }} [o] 中に流す映像（null なら色のグラデーションだけ）
 */
export function createBigText(el, { video = "/home/reel/big.mp4" } = {}) {
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  el.appendChild(cv);
  const ctx = cv.getContext("2d");
  const off = document.createElement("canvas");
  const offCtx = off.getContext("2d");
  let vid = null;
  if (video) {
    vid = document.createElement("video");
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = "auto";
    vid.setAttribute("aria-hidden", "true");
    vid.src = video;
  }
  let words = [];
  let font = "";
  let W = 0;
  let H = 0;
  let dpr = 1;
  let grad = null;
  let last = 0;
  let startAt = Infinity;
  let drawn = false;
  let dead = false;
  el.classList.add("live");

  function layout() {
    if (dead) return;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    const pad = Math.round(fs * 0.3);
    W = Math.ceil(r.width + pad * 2);
    H = Math.ceil(r.height + pad * 2);
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    Object.assign(cv.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${W}px`, height: `${H}px` });
    // 中身（映像＋グラデーション）は半分の細かさで十分
    off.width = Math.max(1, Math.round(W * dpr * 0.5));
    off.height = Math.max(1, Math.round(H * dpr * 0.5));
    const g = offCtx.createLinearGradient(0, 0, off.width, off.height * 0.6);
    g.addColorStop(0, "#1b8ea3");
    g.addColorStop(0.35, "#3f4fb8");
    g.addColorStop(0.65, "#6a3fb0");
    g.addColorStop(1, "#a8448f");
    grad = g;
    font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    ctx.font = font;
    if ("letterSpacing" in ctx) ctx.letterSpacing = cs.letterSpacing;
    const capH = ctx.measureText("H").actualBoundingBoxAscent || fs * 0.7;
    words = [...el.querySelectorAll(".w")].map((w) => {
      const q = w.getBoundingClientRect();
      const text = w.textContent;
      const mw = ctx.measureText(text).width || 1;
      return { text, x: q.left - r.left + pad, y: q.top - r.top + pad + q.height / 2 + capH / 2, sx: q.width / mw };
    });
    drawn = false;
  }

  function draw(now) {
    if (dead || !words.length) return;
    const rv = clamp((now - startAt) / 1700);
    if (rv <= 0) return;
    const playing = vid && vid.readyState >= 2 && !vid.paused;
    // 現れ終わって映像も止まっているなら、描き直さない
    if (rv >= 1 && !playing && drawn) return;
    if (now - last < 33 && rv >= 1) return;
    last = now;
    drawn = rv >= 1;
    // 中身：グラデーションの上に映像を「スクリーン」で重ね、映像の明るい光だけが浮かぶようにする
    const ow = off.width;
    const oh = off.height;
    offCtx.globalCompositeOperation = "source-over";
    offCtx.fillStyle = grad;
    offCtx.fillRect(0, 0, ow, oh);
    if (vid && vid.readyState >= 2) {
      const vw = vid.videoWidth || 16;
      const vh = vid.videoHeight || 9;
      const k = Math.max(ow / vw, oh / vh);
      offCtx.globalCompositeOperation = "screen";
      offCtx.drawImage(vid, (ow - vw * k) / 2, (oh - vh * k) / 2, vw * k, vh * k);
    }
    // 文字の形で切り抜く（左から右へ現れる）
    const e = 1 - Math.pow(1 - rv, 3);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W * e, H);
    ctx.clip();
    ctx.font = font;
    ctx.fillStyle = "#fff";
    for (const w of words) {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.scale(w.sx, 1);
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(off, 0, 0, W, H);
    ctx.restore();
  }

  layout();
  document.fonts?.ready.then(layout);

  return {
    layout,
    draw,
    /** 現れ始める時刻（performance.now() の値） */
    start(at) {
      startAt = at;
      el.classList.add("in");
    },
    // 自動再生できないときは、グラデーションだけで見せる
    play: () => vid?.play().catch(() => {}),
    pause: () => vid?.pause(),
    dispose() {
      dead = true;
      if (vid) {
        vid.pause();
        vid.removeAttribute("src");
        vid.load();
      }
      cv.remove();
      el.classList.remove("live", "in");
    },
  };
}
