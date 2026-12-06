// 見つからないページ（404）
// トップページとほかのページで外枠が別のため、どちらにも属さない共通の 404 ページをここに置く
import type { Metadata } from "next";
import "./globals.css";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `ページが見つかりません | ${site.name}`,
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="ja">
      <body className="grid min-h-screen place-items-center bg-[var(--color-bg)] px-6 text-center">
        <main>
          <p className="font-mono text-sm tracking-[0.3em] text-[var(--color-cyan)]">404 — NOT FOUND</p>
          <h1 className="mt-5 text-2xl font-bold sm:text-3xl">お探しのページが見つかりませんでした</h1>
          <p className="mt-4 text-[var(--color-fg-muted)]">URL が変わったか、ページが削除された可能性があります。</p>
          <p className="mt-10 flex flex-wrap justify-center gap-4">
            <a href="/" className="rounded-full bg-white px-7 py-3 text-sm font-bold text-[#060814]">トップページへ</a>
            <a href="/contact/" className="rounded-full border border-[var(--color-border)] px-7 py-3 text-sm font-bold">お問合せ</a>
          </p>
        </main>
      </body>
    </html>
  );
}
