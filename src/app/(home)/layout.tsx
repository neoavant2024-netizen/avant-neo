// トップページの外枠
// トップページは背景の 3D が主役の専用デザインのため、ほかのページ（(site)）とは別の外枠を持つ。
// 外枠が別なので、トップとほかのページを行き来するとページ全体を読み直す（見た目の指定が混ざらない）。
import type { Metadata } from "next";
import "@/styles/avant.css";
import { baseMetadata } from "@/lib/metadata";

export const metadata: Metadata = baseMetadata;

export default function HomeLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
