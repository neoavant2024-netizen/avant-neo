// 候補 H：AI の視覚（点群と物体認識）
// 自動運転の車が周りを見る仕組み（LiDAR）を、街まるごとの点群で見せる。
// 真ん中の車のセンサーからレーザーが回り、当たった所の点が光っては消える。走る車、立つ人、ビルが点で浮かぶ。
// 「変化」を上げると、生の点群（高さで色分け）から、AI が意味ごとに色分けした姿に変わり、
// 車・人・建物に認識の枠と確からしさ（例：車 0.97）が付く。マウスを置いた所は詳しく解析される。
import * as THREE from "three";
import { rng, labelSprite } from "./common2.js";
import { glowSprite } from "./common.js";

const ROADS = [-1.2, 0, 1.2]; // 道路の中心線（x と z の両方向）
const RW = 0.15; // 道路の半分の幅
const EXT = 2.4; // 街の半分の大きさ
const SCAN = 0.034; // レーザーの走査線の間隔（高さ）

export function createVision() {
  const root = new THREE.Group();
  const r = rng(2024);
  const pos = [];
  const info = []; // 種類（0 地面 1 道路 2 建物 3 人 4 車）, 車の番号（-1 = 動かない）

  const onRoad = (x, z) => ROADS.some((c) => Math.abs(x - c) < RW || Math.abs(z - c) < RW);

  // ---- ビル：街区を 2×2 の区画に分け、区画ごとに建てる ----
  const blocks = [];
  const edges = [-EXT, -1.2 + RW, 0 + RW, 1.2 + RW];
  const ends = [-1.2 - RW, 0 - RW, 1.2 - RW, EXT];
  const buildings = [];
  for (let bx = 0; bx < 4; bx++) {
    for (let bz = 0; bz < 4; bz++) blocks.push([edges[bx], ends[bx], edges[bz], ends[bz]]);
  }
  for (const [x0, x1, z0, z1] of blocks) {
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    for (const [lx0, lx1] of [[x0, mx], [mx, x1]]) {
      for (const [lz0, lz1] of [[z0, mz], [mz, z1]]) {
        if (r() < 0.26) continue;
        const m = 0.05 + r() * 0.04;
        const far = Math.hypot((lx0 + lx1) / 2, (lz0 + lz1) / 2) / 3.4;
        const h = 0.12 + Math.pow(r(), 2.4) * (0.5 + far * 0.75);
        buildings.push({ x0: lx0 + m, x1: lx1 - m, z0: lz0 + m, z1: lz1 - m, h });
      }
    }
  }
  const inBuilding = (x, z) => buildings.some((b) => x > b.x0 - 0.01 && x < b.x1 + 0.01 && z > b.z0 - 0.01 && z < b.z1 + 0.01);
  for (const b of buildings) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0;
    const per = 2 * (w + d);
    const lines = Math.floor(b.h / SCAN);
    const perLine = Math.max(10, Math.floor(per * 95));
    for (let j = 1; j <= lines; j++) {
      const y = j * SCAN;
      for (let k = 0; k < perLine; k++) {
        let u = ((k + r() * 0.6) / perLine) * per;
        let x, z;
        if (u < w) { x = b.x0 + u; z = b.z0; }
        else if ((u -= w) < d) { x = b.x1; z = b.z0 + u; }
        else if ((u -= d) < w) { x = b.x1 - u; z = b.z1; }
        else { u -= w; x = b.x0; z = b.z1 - u; }
        pos.push(x, y, z);
        info.push(2, -1);
      }
    }
    const roof = Math.floor(w * d * 1400);
    for (let k = 0; k < roof; k++) {
      pos.push(b.x0 + r() * w, lines * SCAN, b.z0 + r() * d);
      info.push(2, -1);
    }
  }

  // ---- 地面：センサーを中心にした同心円（LiDAR らしい輪の模様） ----
  for (let k = 0; ; k++) {
    const rad = 0.16 * Math.pow(1.075, k) - 0.1;
    if (rad > EXT * 1.15) break;
    const n = Math.floor(120 + rad * 520);
    const off = r() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (Math.abs(x) > EXT || Math.abs(z) > EXT || inBuilding(x, z)) continue;
      pos.push(x, 0, z);
      info.push(onRoad(x, z) ? 1 : 0, -1);
    }
  }

  // ---- 人：歩道に立つ（円柱と頭） ----
  const people = [];
  while (people.length < 6) {
    const c = ROADS[Math.floor(r() * 3)];
    const along = (r() * 2 - 1) * (EXT - 0.3);
    const side = (r() < 0.5 ? -1 : 1) * (RW + 0.06);
    const p = r() < 0.5 ? [c + side, along] : [along, c + side];
    if (inBuilding(p[0], p[1]) || Math.hypot(p[0], p[1]) < 0.4) continue;
    people.push(p);
  }
  for (const [px, pz] of people) {
    for (let j = 0; j < 4; j++) {
      const y = 0.015 + j * 0.022;
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        pos.push(px + Math.cos(a) * 0.022, y, pz + Math.sin(a) * 0.022);
        info.push(3, -1);
      }
    }
    for (let k = 0; k < 40; k++) {
      const a = r() * Math.PI * 2, b = Math.acos(r() * 2 - 1);
      pos.push(px + Math.sin(b) * Math.cos(a) * 0.02, 0.112 + Math.cos(b) * 0.02, pz + Math.sin(b) * Math.sin(a) * 0.02);
      info.push(3, -1);
    }
  }

  // ---- 車：道路を走る（点は車の向きに沿った局所座標で持ち、位置は毎フレーム計算） ----
  const CARS = 8;
  const cars = [];
  for (let i = 0; i < CARS; i++) {
    const road = ROADS[i % 3];
    cars.push({
      alongX: i % 2 === 0, // true = x 方向に走る
      lane: road + (r() < 0.5 ? -1 : 1) * 0.07,
      speed: (0.22 + r() * 0.2) * (r() < 0.5 ? -1 : 1),
      off: r() * EXT * 2,
      x: 0, z: 0, heading: 0, fade: 1,
    });
  }
  const carStart = pos.length / 3;
  for (let c = 0; c < CARS; c++) {
    // 車体（0.2×0.07×0.1）と屋根（0.11×0.045×0.085）
    const box = (cx, cy, L, H, W, n) => {
      for (let k = 0; k < n; k++) {
        const face = Math.floor(r() * 5);
        let x = (r() - 0.5) * L, y = cy + (r() - 0.5) * H, z = (r() - 0.5) * W;
        if (face === 0) x = L / 2; else if (face === 1) x = -L / 2; else if (face === 2) z = W / 2; else if (face === 3) z = -W / 2; else y = cy + H / 2;
        y = Math.round(y / (SCAN * 0.5)) * SCAN * 0.5;
        pos.push(cx + x, y, z);
        info.push(4, c);
      }
    };
    box(0, 0.05, 0.2, 0.06, 0.1, 260);
    box(-0.015, 0.1, 0.11, 0.04, 0.085, 110);
  }
  const total = pos.length / 3;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("aInfo", new THREE.BufferAttribute(new Float32Array(info), 2));
  const carU = Array.from({ length: CARS }, () => new THREE.Vector4());
  const uniforms = {
    uTime: { value: 0 },
    uSweep: { value: 0 },
    uOpen: { value: 0 },
    uPR: { value: Math.min(devicePixelRatio, 2) },
    uCars: { value: carU },
    uPtr: { value: 0 },
    uPtrXZ: { value: new THREE.Vector2(9, 9) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #define CARS ${CARS}
      uniform float uTime;
      uniform float uSweep;
      uniform float uOpen;
      uniform float uPR;
      uniform vec4 uCars[CARS];
      uniform float uPtr;
      uniform vec2 uPtrXZ;
      attribute vec2 aInfo;
      varying vec3 vC;
      varying float vA;
      void main() {
        vec3 p = position;
        float fade = 1.0;
        int ci = int(aInfo.y + 0.5);
        if (aInfo.y > -0.5) {
          vec4 c = uCars[ci];
          float cs = cos(c.z), sn = sin(c.z);
          p = vec3(c.x + p.x * cs - p.z * sn, p.y, c.y + p.x * sn + p.z * cs);
          fade = c.w;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        // レーザーが通ってからの時間（0 = いま当たった）
        float ang = atan(p.z, p.x);
        float age = fract((uSweep - ang) / 6.2831853);
        float hitL = exp(-age * 4.5);
        // 生の点群：高さで色分け（低い＝バイオレット、高い＝シアン→白）
        float h = clamp(p.y / 1.1, 0.0, 1.0);
        vec3 raw = mix(vec3(0.33, 0.2, 0.85), vec3(0.13, 0.83, 0.93), smoothstep(0.0, 0.35, h));
        raw = mix(raw, vec3(0.95, 0.98, 1.0), smoothstep(0.45, 1.0, h));
        // AI が意味ごとに色分けした姿
        float k = aInfo.x;
        vec3 seg = k < 0.5 ? vec3(0.16, 0.18, 0.36) : k < 1.5 ? vec3(0.08, 0.5, 0.62) : k < 2.5 ? vec3(0.55, 0.36, 0.96) : k < 3.5 ? vec3(1.0, 0.75, 0.3) : vec3(1.0, 0.36, 0.8);
        vec3 col = mix(raw, seg * 1.25, uOpen);
        // マウスの周りは詳しく解析（白く明るく）
        float near = uPtr * smoothstep(0.5, 0.0, distance(p.xz, uPtrXZ));
        col = mix(col, vec3(1.0), near * 0.45);
        float dist = length(p.xz);
        float edge = 1.0 - smoothstep(2.3, 2.75, dist);
        vC = col * (0.8 + hitL * 1.4);
        vA = (0.34 + hitL * 0.66 + near * 0.4) * edge * fade * (k < 1.5 ? 0.7 : 1.0);
        float sz = (k < 1.5 ? 1.5 : 2.1) * (1.0 + hitL * 0.6 + near * 0.5);
        gl_PointSize = sz * uPR * (9.0 / -mv.z);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vC, smoothstep(0.5, 0.15, d) * vA);
      }
    `,
  });
  const cloud = new THREE.Points(geo, mat);
  cloud.frustumCulled = false;
  root.add(cloud);

  // ---- 真ん中の車（自分）とセンサー ----
  const ego = new THREE.Group();
  const egoBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.07, 0.12),
    new THREE.MeshPhysicalMaterial({ color: 0x0b0f1c, metalness: 0.6, roughness: 0.25, clearcoat: 1 })
  );
  egoBody.position.y = 0.05;
  ego.add(egoBody);
  const sensor = glowSprite(0.22);
  sensor.position.y = 0.12;
  ego.add(sensor);
  root.add(ego);

  // ---- 走査の扇：先頭が明るく、後ろへ薄れる ----
  const FAN = 64;
  const fanPos = [0, 0.004, 0];
  const fanA = [1];
  const fanIdx = [];
  const spread = 0.75;
  for (let i = 0; i <= FAN; i++) {
    const a = -spread + (i / FAN) * spread;
    fanPos.push(Math.cos(a) * 2.6, 0.004, Math.sin(a) * 2.6);
    fanA.push(i / FAN);
    if (i > 0) fanIdx.push(0, i, i + 1);
  }
  const fanGeo = new THREE.BufferGeometry();
  fanGeo.setAttribute("position", new THREE.Float32BufferAttribute(fanPos, 3));
  fanGeo.setAttribute("aF", new THREE.Float32BufferAttribute(fanA, 1));
  fanGeo.setIndex(fanIdx);
  const fan = new THREE.Mesh(
    fanGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `attribute float aF; varying float vF; varying float vR; void main(){ vF = aF; vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `varying float vF; varying float vR; void main(){ float a = pow(vF, 6.0) * 0.32 * (1.0 - smoothstep(1.8, 2.6, vR)); gl_FragColor = vec4(0.35, 0.85, 1.0, a); }`,
    })
  );
  // 扇の頂点（中心）は aF=1 にしてあるので、中心ほど明るい
  root.add(fan);

  // ---- 認識の枠と札 ----
  const boxEdges = (L, H, W, color) =>
    new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(L, H, W)),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    );
  const dets = [];
  cars.forEach((c, i) => {
    const frame = boxEdges(0.26, 0.15, 0.14, 0xff5fd2);
    const label = labelSprite(`車 ${(0.9 + r() * 0.09).toFixed(2)}`, { color: "#ff5fd2", height: 0.075 });
    root.add(frame, label);
    dets.push({ frame, label, car: c, y: 0.075 });
  });
  people.forEach(([px, pz]) => {
    const frame = boxEdges(0.08, 0.16, 0.08, 0xffc04d);
    frame.position.set(px, 0.08, pz);
    const label = labelSprite(`人 ${(0.82 + r() * 0.14).toFixed(2)}`, { color: "#ffc04d", height: 0.07 });
    label.position.set(px, 0.22, pz);
    root.add(frame, label);
    dets.push({ frame, label });
  });
  const tall = [...buildings].sort((a, b) => b.h - a.h).slice(0, 4);
  tall.forEach((b) => {
    const frame = boxEdges(b.x1 - b.x0 + 0.04, b.h + 0.04, b.z1 - b.z0 + 0.04, 0xa98bff);
    frame.position.set((b.x0 + b.x1) / 2, b.h / 2, (b.z0 + b.z1) / 2);
    const label = labelSprite(`建物 ${(0.9 + r() * 0.08).toFixed(2)}`, { color: "#a98bff", height: 0.09 });
    label.position.set((b.x0 + b.x1) / 2, b.h + 0.14, (b.z0 + b.z1) / 2);
    root.add(frame, label);
    dets.push({ frame, label });
  });

  // ---- マウスの照準 ----
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.44, 64),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  );
  reticle.rotation.x = -Math.PI / 2;
  root.add(reticle);

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let ptrOn = 0;
  let sweep = 0;

  return {
    root,
    view: { pos: [0.4, 4.6, 7.4], target: [0, 0.05, 0], rotate: 0.32, maxDist: 16 },
    hud(open) {
      return open < 0.5
        ? `AIの視覚　LiDAR の点群 ${total.toLocaleString()} 点　高さで色分け`
        : `AIの視覚　物体認識：車 ${CARS}・人 ${people.length}・建物 ${tall.length}　意味ごとに色分け`;
    },
    update(t, dt, open, input) {
      sweep += dt * 2.1;
      uniforms.uTime.value = t;
      uniforms.uSweep.value = sweep;
      uniforms.uOpen.value = open;
      fan.rotation.y = -sweep;
      sensor.scale.setScalar(0.2 + Math.sin(t * 8) * 0.03);
      for (let i = 0; i < CARS; i++) {
        const c = cars[i];
        const s = ((((t * c.speed + c.off) % (EXT * 2)) + EXT * 2) % (EXT * 2)) - EXT;
        c.x = c.alongX ? s : c.lane;
        c.z = c.alongX ? c.lane : s;
        // 向き：x 方向に走る車は 0 / π、z 方向は ±π/2（局所座標の x を進む向きにそろえる）
        c.heading = c.alongX ? (c.speed > 0 ? 0 : Math.PI) : c.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
        c.fade = 1 - THREE.MathUtils.smoothstep(Math.abs(s), EXT - 0.35, EXT);
        carU[i].set(c.x, c.z, c.heading, c.fade);
      }
      for (const d of dets) {
        let a = THREE.MathUtils.smoothstep(open, 0.35, 0.8);
        if (d.car) {
          const c = d.car;
          d.frame.position.set(c.x, d.y, c.z);
          d.frame.rotation.y = -c.heading;
          d.label.position.set(c.x, 0.24, c.z);
          a *= c.fade;
        }
        d.frame.material.opacity = a * 0.95;
        d.label.material.opacity = a;
        d.label.visible = a > 0.01;
      }
      const onPlane = input.ray.intersectPlane(plane, hit);
      const inside = onPlane && Math.hypot(hit.x, hit.z) < 2.6;
      if (inside) {
        uniforms.uPtrXZ.value.set(hit.x, hit.z);
        reticle.position.set(hit.x, 0.01, hit.z);
      }
      ptrOn += ((inside ? input.strength : 0) - ptrOn) * (1 - Math.exp(-dt * 6));
      uniforms.uPtr.value = ptrOn;
      reticle.material.opacity = ptrOn * 0.8;
      reticle.scale.setScalar(1 + Math.sin(t * 5) * 0.04);
    },
  };
}
