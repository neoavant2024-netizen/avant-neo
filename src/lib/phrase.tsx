// 日本語の見出しを、語の切れ目でだけ改行させる（スマホの Safari は語の途中で改行するため）
// BudouX（Google）で文を語のまとまりに分け、その間に <wbr> を入れる。表示側は word-break: keep-all。
// サーバーで HTML を書き出すときだけ動く（閲覧する人のブラウザには BudouX を送らない）
import { Fragment } from "react";
import { loadDefaultJapaneseParser } from "budoux";

const parser = loadDefaultJapaneseParser();

// BudouX が 1 語として扱う長いカタカナ語の、改行してよい位置（| の所）。「・」の後ろも改行してよい
const EXTRA = ["インフルエンサー|マーケティング", "アウトバウンド|マーケティング", "プロダクション|運営"];
const CUT = "|";

export function Phrase({ text }: { text: string }) {
  const parts = parser.parse(text).flatMap((p) => {
    let q = p.replace(/・(?=.)/g, `・${CUT}`);
    for (const e of EXTRA) q = q.split(e.replace("|", "")).join(e);
    return q.split(CUT).filter(Boolean);
  });
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {p}
        </Fragment>
      ))}
    </>
  );
}
