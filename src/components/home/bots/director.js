// 案内ロボットの演出（ページ本体で動く「台本」）
// いま読んでいる区画に合わせて、案内役のロボットが歩いて来て、手を振る・手で示す・指さす・跳ねる・吹き出しで話す。
// ここでは位置と身ぶりの強さだけを決め、描くのは別の作業場（scene.js）。吹き出しは HTML で出す。
// three.js は読み込まない（ページ本体を重くしないため）。

const UNIT = 1.8; // ロボットの背の高さ（模型の単位）。進んだ距離を模型の単位に直すのに使う
const SLOTS = 1; // 案内役の 1 体だけ
const TURN = 1.3; // 歩くときの向き（真横より少しこちらを向く）

// 吹き出しの文（見出しと同じく句読点は付けない）
const SCRIPT = {
  HOME: { x: 0.86, yaw: -0.2, acts: [["say", "ようこそ アヴァントへ"], ["wave", 2.8], ["wait", 1], ["say", "スクロールでご案内します"]] },
  PHILOSOPHY: { x: 0.3, yaw: 0.45, acts: [["say", "私たちの考え方です"], ["present", 3.2, 1]] },
  VISION: { x: 0.72, yaw: -0.45, acts: [["say", "目指している未来です"], ["present", 3.2, -1]] },
  KEYWORDS: { x: 0.84, yaw: -0.3, acts: [["look", -0.6]] },
  理念: { x: 0.87, yaw: -0.35, acts: [["say", "大切にしている理念です"], ["present", 3.2, -1]] },
  APPROACH: { x: 0.68, yaw: -0.3, acts: [["say", "3つの軸で取り組みます"], ["point", 2.8]] },
  NUMBERS: { x: 0.86, yaw: -0.2, acts: [["say", "4つのフィールドで事業を展開しています"], ["present", 3.2, -1]] },
  "WHO WE ARE": { x: 0.68, yaw: -0.35, acts: [["say", "私たちについてご案内します", "/about/", "会社案内を見る"], ["present", 3.4, -1]] },
  SERVICES: { x: 0.74, yaw: -0.3, acts: [["say", "サービスはこちらです", "/services/", "サービス一覧へ"], ["point", 3]] },
  NEWS: { x: 0.76, yaw: -0.3, acts: [["say", "最新のお知らせです", "/news/", "一覧を見る"], ["present", 3, -1]] },
  CONTACT: { x: 0.82, yaw: -0.15, acts: [["say", "お気軽にご相談ください", "/contact/", "お問合せへ"], ["wave", 3], ["wait", 0.8], ["jump"]] },
};
const CHAT = ["アヴァントの案内ロボットです", "この体はコードで描いています", "どうぞゆっくりご覧ください", "GPUで動いています"];

const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * @param {{ layer: HTMLElement, small: boolean, onHover?: (on: boolean) => void, script?: Record<string, any>, smallQuiet?: boolean }} o
 *   script は区画の名前ごとの台本（省くとトップページの台本）。
 *   smallQuiet はスマホで一度も話さない（最初の区画で手を振るだけ。台本の sm があれば、スマホではそれをする）。ほかのページで使う
 */
export function createDirector({ layer, small, onHover = () => {}, script = SCRIPT, smallQuiet = false }) {
  let W = innerWidth;
  let H = innerHeight;
  const size = () => (small ? Math.min(92, Math.max(76, H * 0.1)) : Math.min(190, Math.max(120, H * 0.19)));
  const floor = () => H - (small ? 50 : 58);

  // ---- 役者（案内役の 1 体） ----
  /** @type {any[]} */
  const actors = [];
  function makeActor(slot, role, x) {
    const a = {
      slot, role, x, z: 0,
      dist: 0, walk: 0, stride: 1, wave: 0, present: 0, point: 0, jump: 0, look: 0, lookUp: 0,
      yaw: x > W / 2 ? -TURN : TURN, presentSide: 1,
      queue: [], task: null, gone: false,
      nextLook: rnd(2, 4),
      say: null,
    };
    actors.push(a);
    return a;
  }
  const h = () => size();
  const y = () => floor();

  // ---- 吹き出し ----
  function bubble() {
    const el = document.createElement("div");
    el.className = "bot-say";
    el.innerHTML = '<p></p><a class="bot-link" tabindex="-1"></a>';
    layer.appendChild(el);
    return { el, p: el.firstChild, link: el.lastChild, text: "", shown: 0, left: 0, px: -1, py: -1, w: 160 };
  }
  // dur を省くと、次の区画に移るまで出し続ける（区画の説明）。秒を渡すと、その秒だけ出して区画の説明に戻る（クリックのひとこと）
  function say(a, text, href, label, dur = Infinity, instant = false) {
    if (!a.say) a.say = bubble();
    const b = a.say;
    if (dur === Infinity) a.main = { text, href, label };
    b.text = text;
    b.shown = instant ? text.length : 0;
    b.left = dur;
    b.p.textContent = instant ? text : "";
    if (href) {
      b.link.href = href;
      b.link.textContent = `${label} →`;
      b.link.hidden = false;
    } else b.link.hidden = true;
    b.el.classList.add("on");
    b.el.classList.toggle("has-link", !!href);
  }
  function drawBubble(a, dt) {
    const b = a.say;
    if (!b) return;
    if (b.left > 0) {
      b.left -= dt;
      if (b.shown < b.text.length) {
        b.shown = Math.min(b.text.length, b.shown + dt * 26);
        b.p.textContent = b.text.slice(0, Math.ceil(b.shown));
        b.w = b.el.offsetWidth || b.w; // 幅は文字が増えるときだけ測る（毎コマ測るとページ全体の計算が走る）
      }
      if (b.left <= 0) {
        const m = a.main;
        if (m) say(a, m.text, m.href, m.label, Infinity, true);
        else b.el.classList.remove("on");
      }
    }
    // 頭の上に置く（画面の端からはみ出さないよう寄せ、しっぽだけロボットを指す）
    const bw = b.w;
    const cx = Math.min(W - 12 - bw / 2, Math.max(12 + bw / 2, a.x));
    const px = Math.round(cx);
    const py = Math.round(y(a) - h(a) - 12);
    if (px !== b.px || py !== b.py) {
      b.px = px;
      b.py = py;
      b.el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -100%)`;
      b.el.style.setProperty("--tail", `${Math.round(a.x - cx)}px`);
    }
  }

  // ---- 案内役をクリックすると、跳ねてひとこと ----
  const hit = document.createElement("button");
  hit.className = "bot-hit";
  hit.tabIndex = -1;
  hit.setAttribute("aria-hidden", "true");
  layer.appendChild(hit);
  let chatNo = 0;
  hit.addEventListener("click", () => {
    const g = guide();
    if (!g || g.gone) return;
    g.jump++;
    say(g, CHAT[chatNo++ % CHAT.length], null, null, 3);
  });
  hit.addEventListener("pointerenter", () => onHover(true));
  hit.addEventListener("pointerleave", () => onHover(false));

  // ---- 動きの手順 ----
  // ["walk", x] 歩く / ["face", yaw] 向く / ["wave"|"present"|"point", 秒, 向き] 身ぶり / ["jump"] 跳ねる
  // ["say", 文, リンク, リンクの文] 話す（待たない。次の区画に移るまで出し続ける）/ ["wait", 秒] / ["look", 向き] / ["leave"] 画面の外へ
  function begin(a, t) {
    const [kind, v1, v2, v3, v4] = t;
    t.left = 0;
    switch (kind) {
      case "walk":
        t.to = v1;
        break;
      case "leave":
        t.to = a.x > W / 2 ? W + h(a) : -h(a);
        break;
      case "face":
        a.yaw = v1;
        t.left = 0.35;
        break;
      case "wave":
      case "present":
      case "point":
        a[kind] = 1;
        if (kind === "present") a.presentSide = v2 ?? 1;
        t.left = v1;
        break;
      case "jump":
        a.jump++;
        t.left = 0.9;
        break;
      case "say":
        say(a, v1, v2, v3);
        break;
      case "wait":
        t.left = v1;
        break;
      case "look":
        a.look = v1;
        break;
    }
  }
  function run(a, dt) {
    if (!a.task) {
      a.task = a.queue.shift() ?? null;
      if (a.task) begin(a, a.task);
      else return idle(a, dt);
    }
    const t = a.task;
    if (t[0] === "walk" || t[0] === "leave") {
      const dx = t.to - a.x;
      const v = speed(a, dx);
      a.stride = Math.abs(dx) > W * 0.22 ? 1.6 : 1;
      const step = Math.min(Math.abs(dx), v * dt);
      a.x += Math.sign(dx) * step;
      a.dist += step / (h(a) / UNIT);
      a.walk = 1;
      if (Math.abs(dx) > 1) a.yaw = dx > 0 ? TURN : -TURN;
      if (Math.abs(t.to - a.x) < 0.5) {
        a.walk = 0;
        if (t[0] === "leave") a.gone = true;
        a.task = null;
      }
      return;
    }
    t.left -= dt;
    if (t.left <= 0) {
      if (t[0] === "wave" || t[0] === "present" || t[0] === "point") a[t[0]] = 0;
      a.task = null;
    }
  }
  // 歩く速さ（遠くへは小走りで、待たせない）
  const speed = (a, dx) => h(a) * (Math.abs(dx) > W * 0.22 ? 2 : 1.2);

  // 何もしていないときは、ときどき見回す
  function idle(a, dt) {
    a.walk = 0;
    a.nextLook -= dt;
    if (a.nextLook <= 0) {
      a.nextLook = rnd(2.5, 5);
      a.look = Math.random() < 0.35 ? 0 : rnd(-0.6, 0.6);
      a.lookUp = rnd(-0.2, 0.4);
    }
  }
  const stop = (a) => {
    a.queue.length = 0;
    a.task = null;
    a.wave = a.present = a.point = 0;
    a.look = 0;
    a.lookUp = 0;
    a.main = null;
    a.say?.el.classList.remove("on");
    if (a.say) a.say.left = 0;
  };

  // ---- 案内役 ----
  const guide = () => actors.find((a) => a.role === "guide");
  let section = "";
  let pending = "";
  let pendingT = 0;
  let cued = 0;
  function cue(name) {
    const sc = script[name];
    if (!sc) return;
    let g = guide();
    if (!g || g.gone) {
      if (g) actors.splice(actors.indexOf(g), 1);
      g = makeActor(0, "guide", W + size());
    }
    stop(g);
    const x = small ? W - 46 : W * sc.x;
    // スマホの最後の区画は、お問合せのボタンに吹き出しが重なるので、話さずに手を振るだけ
    // スマホは最初の区画と最後の区画では話さない（吹き出しが見出しやボタンに重なるため）
    const quiet = small && (smallQuiet ? (cued === 0 ? [["wave", 2.8]] : (sc.sm ?? [])) : name === "CONTACT" ? [["wave", 3], ["jump"]] : name === "HOME" ? [["wave", 2.8]] : null);
    cued++;
    const acts = (quiet || sc.acts).map((act) => [...act]);
    // 最初のひとことは、歩き出すと同時に出す（着くまで待たせない）
    const q = [];
    if (acts[0]?.[0] === "say") q.push(acts.shift());
    q.push(["walk", x], ["face", small ? -0.25 : sc.yaw], ...acts);
    g.queue.push(...q);
  }

  let hitShown = false;
  let lastSent = 0;
  const out = new Array(SLOTS).fill(null);

  /**
   * 毎コマ呼ぶ。描く側へ渡す一覧（変化がなく、もう消してあるときは null）を返す
   * @param {number} dt
   * @param {string} name いま読んでいる区画の名前
   */
  function update(dt, name) {
    W = innerWidth;
    H = innerHeight;
    // 区画が 0.25 秒続いたら、その区画の台本を始める（速くスクロールしている途中では切り替えない）
    if (name && name !== section) {
      if (name !== pending) {
        pending = name;
        pendingT = 0;
      }
      pendingT += dt;
      if (pendingT > 0.25) {
        section = name;
        cue(name);
      }
    }
    for (const a of actors) run(a, dt);
    // 吹き出しと、案内役を押せる範囲
    for (const a of actors) drawBubble(a, dt);
    const g = guide();
    const showHit = !!g && !g.gone && g.x > 0 && g.x < W;
    if (showHit) {
      const gh = h(g);
      hit.style.transform = `translate(${Math.round(g.x - gh * 0.22)}px, ${Math.round(y(g) - gh)}px)`;
      hit.style.width = `${Math.round(gh * 0.44)}px`;
      hit.style.height = `${Math.round(gh)}px`;
    }
    if (showHit !== hitShown) {
      hitShown = showHit;
      hit.classList.toggle("on", showHit);
    }

    // 描く側へ渡す一覧（番号はロボットごとに固定）
    out.fill(null);
    let n = 0;
    for (const a of actors) {
      if (a.gone) continue;
      const gh = h(a);
      if (a.x < -gh || a.x > W + gh) continue;
      out[a.slot] = {
        x: a.x, y: y(a), z: a.z, h: gh,
        dist: a.dist, walk: a.walk, stride: a.stride, wave: a.wave, present: a.present, point: a.point,
        jump: a.jump, look: a.look, lookUp: a.lookUp, yaw: a.yaw, presentSide: a.presentSide,
      };
      n++;
    }
    if (!n && !lastSent) return null;
    lastSent = n;
    return out.map((b) => (b ? { ...b } : null));
  }

  function dispose() {
    layer.textContent = "";
    actors.length = 0;
  }

  return { update, dispose };
}
