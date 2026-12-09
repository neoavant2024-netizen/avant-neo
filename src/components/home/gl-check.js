// GPU で WebGL2 が使えるか（CPU だけで描く代わりの仕組みしかない環境では、3D とロボットを出さない）
export function hasFastGL() {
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

// 作業場（Web Worker）で 3D を描けるか
// 描画面を作業場へ渡せても、作業場の中で WebGL2 を使えないブラウザがある（iOS 16.4〜16.x の Safari など）。
// そのときはページ本体で描く
export function canDrawInWorker() {
  try {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return false;
    if (!("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return false;
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
