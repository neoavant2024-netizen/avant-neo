// 静的書き出し（out/）の先読み用ファイルの置き場所を補う
//
// トップページとほかのページで外枠を分けるため、ページを (home) と (site) にまとめている。
// このとき Next.js は先読み用のファイルを「__next.!KHNpdGUp/services.txt」のようにフォルダの中へ書き出すが、
// ブラウザは「__next.!KHNpdGUp.services.txt」という 1 つの名前で取りに来るため、見つからず 404 になる。
// フォルダの中のファイルを、点でつないだ名前でも置いておく（元のファイルは消さない）。
import { readdirSync, statSync, copyFileSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

const OUT = "out";
let added = 0;

function filesUnder(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesUnder(p) : [p];
  });
}

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const f of filesUnder(p)) {
        const flat = join(dir, relative(dir, f).split(sep).join("."));
        if (!existsSync(flat)) {
          copyFileSync(f, flat);
          added++;
        }
      }
    } else if (name !== "_next") {
      walk(p);
    }
  }
}

walk(OUT);
console.log(`先読み用のファイルを ${added} 件補いました`);
