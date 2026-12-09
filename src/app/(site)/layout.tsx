// トップページ以外のページの外枠
// 見た目はトップページと同じ指定（styles/avant.css）に、ほかのページだけで使う指定（styles/pages.css）を足す。
// トップページは (home) に別の外枠を持つ。行き来するとページ全体を読み直す。
import type { Metadata } from "next";
import "@/styles/avant.css";
import "@/styles/pages.css";
import { baseMetadata } from "@/lib/metadata";

export const metadata: Metadata = baseMetadata;

export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
