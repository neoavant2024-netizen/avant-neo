// トップ以外のページの部品（外枠・最初の画面・最後のお問合せの区切り）
// 見た目はトップページと同じ作り（黒地・細い縦線・四隅の枠・大きな英字・明朝体の見出し・左下の区画の表示・案内ロボット）。
import type { CSSProperties, ReactNode } from "react";
import { Cursor, ScreenDecor, SiteFooter, SiteHeader, type PageKey } from "@/components/chrome/Chrome";
import SiteRuntime from "./SiteRuntime";
import { site } from "@/lib/site";
import { Phrase } from "@/lib/phrase";

// 文字が順番に出るときの遅れ（何番目か）
export const d = (n: number) => ({ "--d": n }) as CSSProperties;

// JavaScript が動かない環境では、文字を最初から見せる
const NOSCRIPT_CSS =
  "#cursor{display:none!important}.ln>span,.fade,[data-reveal],.big{opacity:1!important;transform:none!important}.svc-img::after{display:none!important}";

/**
 * ページの外枠
 * @param current ヘッダーで「いまのページ」にする項目
 * @param robot   案内ロボットの台本の名前（robot-script.js）
 */
export function PageShell({ current, robot, children }: { current: PageKey; robot: string; children: ReactNode }) {
  return (
    <>
      <ScreenDecor />
      <div id="bots" aria-hidden="true" />
      <noscript>
        <style dangerouslySetInnerHTML={{ __html: NOSCRIPT_CSS }} />
      </noscript>
      <Cursor />
      <SiteHeader current={current} />
      <div className="hud hud-left" aria-hidden="true">
        <span className="hud-no" data-sec-no>
          01
        </span>
        <span className="hud-sep" data-sec-total />
        <span className="hud-name" data-sec-name />
        <span className="hud-bar">
          <i data-progress />
        </span>
      </div>
      <main className="page">{children}</main>
      <SiteFooter current={current} />
      <SiteRuntime page={robot} />
    </>
  );
}

/**
 * ページの最初の画面：大きな英字（中を映像が流れる）と、明朝体の日本語の見出し
 * @param en     大きな英字（区画の名前にもなる）
 * @param title  見出し（行ごとの配列）
 * @param sans   見出しを明朝体でなくゴシック体にする（明朝体の字を用意していない見出し用）
 */
export function PageHero({
  en,
  title,
  lead,
  crumbs = [],
  sans = false,
  meta,
}: {
  en: string;
  title: string[];
  lead?: string;
  crumbs?: { label: string; href?: string }[];
  sans?: boolean;
  meta?: ReactNode;
}) {
  const words = en.split(" ");
  return (
    <section className="sec page-hero" data-name={en}>
      <div className="ph-bg" aria-hidden="true" />
      <div className="wrap">
        <p className="crumb" data-reveal>
          <a href="/">HOME</a>
          {crumbs.map((c) => (
            <span key={c.label}>
              <i>/</i>
              {c.href ? <a href={c.href}>{c.label}</a> : c.label}
            </span>
          ))}
        </p>
        <p className="big grad" data-big aria-hidden="true">
          <span className="l">
            {words.map((w, i) => (
              <span key={w}>
                {i > 0 && " "}
                <span className="w">{w}</span>
              </span>
            ))}
          </span>
        </p>
        <div className="ph-foot">
          <div className="ph-head">
            {meta}
            <h1 className={sans ? "ph-title sans" : "ph-title"} data-reveal>
              {title.map((t, i) => (
                <span className="ln" key={t}>
                  <span style={d(i)}>{sans ? <Phrase text={t} /> : t}</span>
                </span>
              ))}
            </h1>
          </div>
          {lead && (
            <p className="lead fade" data-reveal style={d(title.length)}>
              <Phrase text={lead} />
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

// 区画の見出し（英字の小見出し＋大きな見出し。b で囲んだ語はグラデーション）
export function SecHead({ en, children, center = false }: { en: string; children: ReactNode; center?: boolean }) {
  return (
    <div className={center ? "sec-head center" : "sec-head"}>
      <p className={center ? "eyebrow center" : "eyebrow"} data-reveal>
        {en}
      </p>
      <h2 className="headline sm" data-reveal>
        <span className="ln">
          <span>{children}</span>
        </span>
      </h2>
    </div>
  );
}

// ページの最後のお問合せの区切り（トップの最後の区切りと同じ作り）
export function ContactCta() {
  return (
    <section className="sec page-cta" data-name="CONTACT">
      <div className="pc-glow" aria-hidden="true" />
      <div className="wrap center">
        <p className="eyebrow center" data-reveal>
          CONTACT
        </p>
        <h2 className="cta-title" data-reveal>
          <span className="ln">
            <span style={d(0)}>次の一手を</span>
          </span>
          <span className="ln">
            <span style={d(1)}>
              <b className="grad">共に</b>
            </span>
          </span>
        </h2>
        <p className="body center fade" data-reveal style={d(2)}>
          <Phrase text="生成AI・マーケティング・WEB戦略のご相談はお気軽に。" />
          <br />
          <Phrase text="貴社の課題に合わせた最適なアプローチをご提案します。" />
        </p>
        <div className="actions center fade" data-reveal style={d(3)}>
          <a href="/contact/" className="btn btn-primary btn-lg magnetic">
            お問合せはこちら<i className="arw">→</i>
          </a>
          <a href={`mailto:${site.email}`} className="btn btn-ghost btn-lg mono magnetic">
            {site.email}
          </a>
        </div>
      </div>
    </section>
  );
}
