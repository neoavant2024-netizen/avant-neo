// 見つからないページ（404）
// トップページとほかのページで外枠が別のため、どちらにも属さない共通の 404 ページをここに置く。
// 見た目はほかのページと同じ指定。動きの処理は読み込まない（そのため自前のカーソルは出さず、ふつうのカーソルに戻す）
import type { Metadata } from "next";
import "@/styles/avant.css";
import "@/styles/pages.css";
import { Mark, ScreenDecor } from "@/components/chrome/Chrome";
import { site } from "@/lib/site";
import { Phrase } from "@/lib/phrase";

export const metadata: Metadata = {
  title: `ページが見つかりません | ${site.name}`,
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="ja">
      <body className="plain">
        <ScreenDecor />
        <header className="site-header">
          <a href="/" className="logo" aria-label={`${site.name} トップへ`}>
            <Mark />
            <span className="jp">株式会社アヴァント</span>
          </a>
        </header>
        <main className="page">
          <section className="sec page-hero">
            <div className="ph-bg" aria-hidden="true" />
            <div className="wrap">
              <p className="crumb in">404 — NOT FOUND</p>
              <p className="big grad in" aria-hidden="true">
                404
              </p>
              <div className="ph-foot">
                <h1 className="ph-title sans">
                  <Phrase text="お探しのページが見つかりませんでした" />
                </h1>
                <p className="lead">
                  <Phrase text="URL が変わったか、ページが削除された可能性があります。" />
                </p>
              </div>
              <div className="actions">
                <a href="/" className="btn btn-primary">
                  トップページへ<i className="arw">→</i>
                </a>
                <a href="/contact/" className="btn btn-ghost">
                  お問合せ
                </a>
              </div>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
