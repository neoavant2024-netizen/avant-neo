// 模様や文字の札を描くための、画面に出さない描画面を作る
// 作業場（Web Worker）の中では OffscreenCanvas を使う。OffscreenCanvas のないブラウザ（iOS 16.3 以前の Safari など）で
// ページ本体が描くときは、普通の canvas で代わりに作る（three.js はどちらも同じように模様として使える）
export function makeCanvas(width, height) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}
