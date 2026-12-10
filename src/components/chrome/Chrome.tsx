// サイトの外まわり（ロゴ・ヘッダー・フッター・画面の飾り）
// トップページとほかのページで同じものを使う。ロゴを差し替えるときは Mark だけを直す。
import { Fragment } from "react";
import { Addr } from "@/lib/address";
import { offices, site } from "@/lib/site";

export function Mark() {
  return (
    <svg viewBox="0 0 40 40" className="mark" aria-hidden="true">
      <circle cx="20" cy="20" r="17" />
      <path d="M11 29 L20 10 L29 29 M14.6 22 H25.4" />
      <circle className="node" cx="20" cy="10" r="2.2" />
    </svg>
  );
}

export type PageKey = "home" | "services" | "about" | "news" | "access" | "contact";

const NAV: { key: PageKey; en: string; ja: string; href: string }[] = [
  { key: "home", en: "HOME", ja: "ホーム", href: "/" },
  { key: "services", en: "SERVICES", ja: "サービス", href: "/services/" },
  { key: "about", en: "ABOUT", ja: "会社案内", href: "/about/" },
  { key: "news", en: "NEWS", ja: "お知らせ", href: "/news/" },
  { key: "access", en: "ACCESS", ja: "アクセス", href: "/access/" },
];

// トップページでは「ホーム」とロゴを押すと、読み込み直さずに先頭へ戻る（data-link）
const homeLink = (home: boolean) => (home ? { href: "#top", "data-link": true } : { href: "/" });

export function SiteHeader({ current }: { current: PageKey }) {
  const home = current === "home";
  return (
    <header className="site-header">
      <a {...homeLink(home)} className="logo magnetic" aria-label={`${site.name} トップへ`}>
        <Mark />
        <span className="jp">株式会社アヴァント</span>
      </a>
      <nav className="nav" aria-label="メインメニュー">
        {NAV.map((n) => (
          <a
            key={n.key}
            {...(n.key === "home" ? homeLink(home) : { href: n.href })}
            aria-current={n.key === current ? "page" : undefined}
          >
            <small>{n.en}</small>
            {n.ja}
          </a>
        ))}
      </nav>
      <a
        href="/contact/"
        className="btn btn-ghost btn-sm magnetic"
        aria-current={current === "contact" ? "page" : undefined}
      >
        お問合せ
      </a>
      <button className="menu-btn" aria-label="メニュー" data-menu>
        <i />
        <i />
      </button>
    </header>
  );
}

export function SiteFooter({ current }: { current: PageKey }) {
  const home = current === "home";
  return (
    <footer className="site-footer" id="footer">
      <div className="wrap">
        <div className="f-top">
          <div>
            <a {...homeLink(home)} className="logo" aria-label={`${site.name} トップへ`}>
              <Mark />
              <span>AVANT</span>
            </a>
            <p className="f-tag">{site.tagline}</p>
            <a className="f-mail" href={`mailto:${site.email}`}>
              {site.email}
            </a>
          </div>
          <div className="f-office">
            {offices.map((o) => (
              <Fragment key={o.name}>
                <p className="f-h">{o.name}</p>
                <p>
                  <Addr zip={o.zip} address={o.address} />
                </p>
              </Fragment>
            ))}
          </div>
          <nav className="f-nav" aria-label="フッターメニュー">
            <a {...homeLink(home)}>Home</a>
            <a href="/services/">Services</a>
            <a href="/about/">About</a>
            <a href="/news/">News</a>
            <a href="/access/">Access</a>
            <a href="/contact/">Contact</a>
          </nav>
        </div>
        <p className="copy">
          © {new Date().getFullYear()} {site.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

// 設計図のような縦の罫線と、画面の四隅のかぎ括弧・カーソル
export function ScreenDecor() {
  return (
    <>
      <div className="guides" aria-hidden="true">
        <div className="wrap">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="frame" aria-hidden="true">
        <i className="tl" />
        <i className="tr" />
        <i className="bl" />
        <i className="br" />
      </div>
    </>
  );
}

export function Cursor() {
  return (
    <div id="cursor" aria-hidden="true">
      <i className="dot" />
      <i className="ring" />
    </div>
  );
}
