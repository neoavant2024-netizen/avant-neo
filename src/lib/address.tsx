// 住所を「〒番号／都道府県／市区町村／町名と丁目／番地／建物名」のまとまりに分け、まとまりの途中では改行させない
// （そのままだと「ヴィラパン｜フィーリ」「2丁｜目」「802番｜地1」のように語の途中で改行するため）
import { Fragment } from "react";

function chunks(address: string): string[] {
  const m = address.match(/^(.+?[都道府県])(.+?[市区町村])(.*)$/);
  const head = m ? [m[1], m[2]] : [];
  const rest = m ? m[3] : address;
  // 空白はそのまま残し、空白でない所は「丁目」の後ろでも分ける
  const tail = rest.split(/(\s+)/).flatMap((w) => (/^\s+$/.test(w) ? [w] : w.split(/(?<=丁目)(?=.)/)));
  return [...head, ...tail].filter(Boolean);
}

export function Addr({ zip, address, gap = " " }: { zip?: string; address: string; gap?: string }) {
  const parts = [...(zip ? [`〒${zip}`, gap] : []), ...chunks(address)];
  return (
    <>
      {parts.map((p, i) => {
        if (/^\s+$/.test(p)) return <Fragment key={i}>{p}</Fragment>;
        const prev = parts[i - 1];
        return (
          <Fragment key={i}>
            {i > 0 && !/^\s+$/.test(prev) && <wbr />}
            <span className="nw">{p}</span>
          </Fragment>
        );
      })}
    </>
  );
}
