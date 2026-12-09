// トップページ
// 文章はすべてこの HTML に書き出す（検索エンジンにも読める）。背景の 3D と動きは HomeRuntime が後から付ける。
// 各区画の data-* は 3D の置き方：stage＝場面（a 神経網・g 注意の層・h AIの視覚・c AIチップ）、
// x / y＝横・縦にずらす割合、open＝区画の始めと終わりの変化の度合い、dim＝明るさ、zoom＝遠さ（末尾の m はスマホ用）
import { Fragment, type CSSProperties } from "react";
import HomeRuntime from "@/components/home/HomeRuntime";
import { news, offices, pillars, services, site } from "@/lib/site";

// 文字が順番に出るときの遅れ（何番目か）
const d = (n: number) => ({ "--d": n }) as CSSProperties;

function Mark() {
  return (
    <svg viewBox="0 0 40 40" className="mark" aria-hidden="true">
      <circle cx="20" cy="20" r="17" />
      <path d="M11 29 L20 10 L29 29 M14.6 22 H25.4" />
      <circle className="node" cx="20" cy="10" r="2.2" />
    </svg>
  );
}

// JavaScript が動かない環境では、読み込み中の幕を出さず、文字を最初から見せる
const NOSCRIPT_CSS =
  "#loader,#cursor{display:none!important}.ln>span,.fade,[data-reveal],.big{opacity:1!important;transform:none!important}";

// ファーストビューで流れるカード（絵は生成AIで制作。clip はマウスを乗せたときに動く映像）
const reel = [
  { key: "chip", en: "SEMICONDUCTOR", jp: "計算の力", clip: true },
  { key: "deep", en: "DEEP LEARNING", jp: "学ぶ", clip: false },
  { key: "neural", en: "NEURAL NETWORK", jp: "知性", clip: true },
  { key: "code", en: "SOFTWARE", jp: "つくる", clip: true },
  { key: "lens", en: "FILM & VISUAL", jp: "表現する", clip: true },
  { key: "data", en: "DATA", jp: "価値に変える", clip: false },
  { key: "city", en: "SMART CITY", jp: "社会へ", clip: true },
  { key: "earth", en: "GLOBAL NETWORK", jp: "つながる", clip: true },
];

const keywords = ["Generative AI", "DX", "SNS Marketing", "Influencer", "Web Production", "Live Commerce", "EC", "Branding", "Data Driven"];

export default function Home() {
  return (
    <>
      <div id="gl-wrap" aria-hidden="true" />
      {/* ファーストビューの幕（3D を隠す暗い面。スクロールすると薄くなって 3D に替わる） */}
      <div id="hero-film" aria-hidden="true" />
      <div className="guides" aria-hidden="true">
        <div className="wrap">
          <i /><i /><i /><i /><i /><i /><i />
        </div>
      </div>
      <div className="frame" aria-hidden="true">
        <i className="tl" /><i className="tr" /><i className="bl" /><i className="br" />
      </div>

      {/* 読み込み中の画面 */}
      {/* 案内ロボット（手前の透明な描画面と吹き出し。中身は動きの司令役が作る） */}
      <div id="bots" aria-hidden="true" />
      {/* オープニング：散らばった光の点が集まってロゴになり、明朝体のコピーが出る（押すと飛ばせる・2 回目からは出ない） */}
      <div id="loader">
        <canvas className="op-dots" aria-hidden="true" />
        <div className="loader-mark">
          <Mark />
        </div>
        <p className="op-copy" aria-hidden="true">
          <span>AIとテクノロジーで</span>
          <span>ビジネスを次の時代へ</span>
        </p>
        <p className="loader-status" data-status>起動しています</p>
        <button className="op-skip" data-skip>スキップ</button>
        <div className="loader-bar"><i data-bar /></div>
      </div>
      <noscript>
        <style dangerouslySetInnerHTML={{ __html: NOSCRIPT_CSS }} />
      </noscript>

      <div id="cursor" aria-hidden="true"><i className="dot" /><i className="ring" /></div>

      <header className="site-header">
        <a href="#top" className="logo magnetic" data-link aria-label={`${site.name} トップへ`}>
          <Mark />
          <span className="jp">株式会社アヴァント</span>
        </a>
        <nav className="nav" aria-label="メインメニュー">
          <a href="#top" data-link><small>HOME</small>ホーム</a>
          <a href="/services/"><small>SERVICES</small>サービス</a>
          <a href="/about/"><small>ABOUT</small>会社案内</a>
          <a href="/news/"><small>NEWS</small>お知らせ</a>
          <a href="/access/"><small>ACCESS</small>アクセス</a>
        </nav>
        <a href="/contact/" className="btn btn-ghost btn-sm magnetic">お問合せ</a>
        <button className="menu-btn" aria-label="メニュー" data-menu><i /><i /></button>
      </header>

      <div className="hud hud-left" aria-hidden="true">
        <span className="hud-no" data-sec-no>01</span><span className="hud-sep">/ 11</span>
        <span className="hud-name" data-sec-name>HOME</span>
        <span className="hud-bar"><i data-progress /></span>
      </div>
      <div className="hud hud-right">
        <span className="hud-stage" data-stage-name>ニューラル・コア</span>
        <span className="hud-text" data-stage-hud />
        <button className="sys-btn" data-sys>このサイトの仕組み</button>
      </div>
      <aside className="sys-panel" aria-live="polite">
        <p className="sys-title">このサイトの仕組み</p>
        <p className="sys-lead">最初の画面のカードの絵と映像は、生成AIで制作したものです。スクロールすると現れる背景の立体は、画像や動画ではありません。いまこの画面で、あなたのパソコンの GPU が 1 秒間に何十回も計算して描いています。</p>
        <dl>
          <dt>描画の方式</dt><dd data-s="api">—</dd>
          <dt>描く場所</dt><dd data-s="thread">—</dd>
          <dt>GPU</dt><dd data-s="gpu">—</dd>
          <dt>1 秒間の描画回数</dt><dd data-s="fps">—</dd>
          <dt>描いている場面</dt><dd data-s="name">—</dd>
          <dt>点の数</dt><dd data-s="points">—</dd>
          <dt>線の数</dt><dd data-s="lines">—</dd>
          <dt>三角形の数</dt><dd data-s="triangles">—</dd>
          <dt>描画命令</dt><dd data-s="calls">—</dd>
          <dt>シェーダー（GPU の計算手順）</dt><dd data-s="programs">—</dd>
        </dl>
        <p className="sys-note">スクロールに合わせて、4 つの場面（神経網・注意の層・AIの視覚・AIチップ）を切り替えています。切り替えの崩れる模様も、GPU の計算です。</p>
      </aside>

      <main id="top">
        {/* ① ヒーロー：縦長のカードが流れ続け、下に大きな英字（文字の形の中を映像が流れる）と明朝体のコピー */}
        <section className="sec hero" data-stage="a" data-x="0.21" data-xm="0" data-ym="-0.27" data-open="0,0.15" data-dim="1" data-dimm="0.9" data-zoom="0.92" data-zoomm="2.3" data-name="HOME">
          <div className="reel" data-reveal aria-hidden="true">
            <div className="reel-track">
              {[0, 1].map((round) =>
                reel.map((c) => (
                  <figure className="card" key={`${round}-${c.key}`} data-clip={c.clip ? c.key : undefined}>
                    <img src={`/home/reel/${c.key}.webp`} alt="" width={600} height={1000} decoding="async" />
                    <figcaption><span>{c.en}</span><em>{c.jp}</em></figcaption>
                  </figure>
                ))
              )}
            </div>
          </div>
          <div className="hero-copy">
            <p className="big grad" data-big aria-hidden="true">
              <span className="l"><span className="w">AI &amp;</span> <span className="w">TECHNOLOGY</span></span>
              <span className="l"><span className="w">FOR THE</span> <span className="w">NEXT ERA</span></span>
            </p>
            <div className="hero-foot">
              <h1 className="hero-jp" data-reveal>
                <span className="ln"><span style={d(0)}>AIとテクノロジーで</span></span>
                <span className="ln"><span style={d(1)}>ビジネスを次の時代へ</span></span>
              </h1>
              <p className="lead fade" data-reveal style={d(2)}>{site.description}</p>
            </div>
          </div>
        </section>

        {/* ② PHILOSOPHY */}
        <section className="sec split right" data-stage="a" data-x="-0.24" data-xm="0" data-open="0.15,0.55" data-dim="0.9" data-dimm="0.42" data-zoom="0.95" data-zoomm="1.3" data-name="PHILOSOPHY">
          <p className="ghost" aria-hidden="true">PHILOSOPHY</p>
          <div className="wrap">
            <div className="col">
              <h2 className="headline h2" data-reveal>
                <span className="ln"><span style={d(0)}>AIという<wbr />新たな知性を</span></span>
                <span className="ln"><span style={d(1)}><b className="grad">業務プロセス</b>に<wbr />実装する</span></span>
              </h2>
              <p className="body fade" data-reveal style={d(2)}>
                机上の空論ではなく、市場で得た実践知から戦略を描きます。<br />
                生成AI活用・SNSマーケ・WEB制作／DX化まで一気通貫で支援。<br />
                経営課題に応じ、技術を「使える形」で現場に実装します。
              </p>
            </div>
          </div>
        </section>

        {/* ③ VISION */}
        <section className="sec split left" data-stage="a" data-x="0.24" data-xm="0" data-open="0.55,0.2" data-dim="0.9" data-dimm="0.42" data-zoom="0.95" data-zoomm="1.3" data-name="VISION">
          <p className="ghost" aria-hidden="true">VISION</p>
          <div className="wrap">
            <div className="col">
              <h2 className="headline h2" data-reveal>
                <span className="ln"><span style={d(0)}>人と事業を</span></span>
                <span className="ln"><span style={d(1)}><b className="grad">テクノロジーで前へ</b></span></span>
              </h2>
              <p className="body fade" data-reveal style={d(2)}>
                AIは目的ではなく、人の可能性を引き出す手段です。<br />
                技術と実践知を掛け合わせ、次の一手を共に描きます。<br />
                変化の速い時代に、確かな成果への道筋をつくります。
              </p>
            </div>
          </div>
        </section>

        {/* ④ キーワードの帯 */}
        <section className="sec marquee-sec" data-stage="a" data-x="0" data-xm="0" data-open="0.2,0.25" data-dim="0.5" data-dimm="0.4" data-zoom="0.9" data-zoomm="1.2" data-name="KEYWORDS">
          <div className="marquee" aria-label="キーワード">
            <div className="track" data-marquee>
              {keywords.map((k) => (
                <Fragment key={k}>
                  <span>{k}</span><i>◆</i>
                </Fragment>
              ))}
            </div>
          </div>
        </section>

        {/* ⑤ 理念 */}
        <section className="sec rinen" data-stage="a" data-x="0" data-xm="0" data-open="0.25,0.3" data-dim="0.42" data-dimm="0.32" data-zoom="0.8" data-zoomm="1.1" data-name="理念">
          <div className="wrap">
            <div className="rinen-box" data-reveal>
              <p className="eyebrow center" data-scramble>理念 / 利他利己</p>
              <p className="rinen-main">
                <span className="ln"><span style={d(0)}>顧客に<wbr />利益を<wbr />得て<wbr />頂く<wbr />ことから</span></span>
                <span className="ln"><span style={d(1)}><b className="grad">弊社の<wbr />利益に<wbr />つながる</b></span></span>
              </p>
              <p className="body center fade" style={d(2)}>「利他」と「利己」は対立しない。相手の成功を第一に考え抜くことが、めぐりめぐって自社の成長につながる——その信念を、私たちは事業の根幹に置いています。</p>
            </div>
          </div>
        </section>

        {/* ⑥ APPROACH（注意の層） */}
        <section className="sec approach" data-stage="g" data-x="0.23" data-xm="0" data-open="0,1" data-dim="1" data-dimm="0.35" data-zoom="1" data-zoomm="1.45" data-name="APPROACH">
          <p className="ghost" aria-hidden="true">APPROACH</p>
          <div className="wrap">
            <div className="col">
              <h2 className="headline h2" data-reveal>
                <span className="ln"><span style={d(0)}>3つの軸で<wbr /><b className="grad">経営</b>を前へ</span></span>
              </h2>
              <p className="body fade" data-reveal style={d(1)}>
                テクノロジー・マーケティング・実践知見。<br />
                3つの領域を掛け合わせ、貴社の経営課題に最適なアプローチを設計します。
              </p>
              <ol className="pillars">
                {pillars.map((p) => (
                  <li key={p.no} data-reveal>
                    <span className="p-no">{p.no}</span>
                    <div>
                      <h3>{p.title}</h3>
                      <p className="p-desc">{p.desc}</p>
                      <p className="tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ⑦ 数字 */}
        <section className="sec stats" data-stage="g" data-x="0" data-xm="0" data-open="1,1" data-dim="0.3" data-dimm="0.25" data-zoom="1.1" data-zoomm="1.5" data-name="NUMBERS">
          <div className="wrap">
            <ul className="stat-list">
              <li data-reveal><p className="num"><span data-count="1999" data-group="0">1999</span><small>年</small></p><p className="stat-label">創業</p></li>
              <li data-reveal style={d(1)}><p className="num"><span data-count={services.length}>{services.length}</span><small>Fields</small></p><p className="stat-label">事業領域</p></li>
              <li data-reveal style={d(2)}><p className="num"><span data-count="100">100</span><small>%</small></p><p className="stat-label">実践への還元</p></li>
            </ul>
          </div>
        </section>

        {/* ⑧ WHO WE ARE（AI の視覚） */}
        <section className="sec who" id="who" data-stage="h" data-x="0.24" data-xm="0" data-open="0,1" data-dim="0.95" data-dimm="0.5" data-zoom="1.08" data-zoomm="1.35" data-name="WHO WE ARE">
          <div className="wrap">
            <div className="col">
              <h2 className="headline h2" data-reveal>
                <span className="ln"><span style={d(0)}>私たちは<wbr />自ら市場に立つ</span></span>
                <span className="ln"><span style={d(1)}><b className="grad">プレイヤーである</b></span></span>
              </h2>
              <p className="body strong fade" data-reveal style={d(2)}>机上の理論ではなく、現場で確かめた事実だけを、戦略に変える。</p>
              <p className="body fade" data-reveal style={d(3)}>評論家ではない。自らリスクを取り、事業を張る当事者だからこそ届けられる「生きた知見」があります。成功も失敗も、すべては市場で得た一次情報です。</p>
              <ul className="traits">
                <li className="trait c1" data-reveal><span className="det">FIELD-PROVEN <em>0.98</em></span><h3>現場で実証する</h3><p>自社事業の最前線で掴んだ一次情報。</p></li>
                <li className="trait c2" data-reveal style={d(1)}><span className="det">DATA-DRIVEN <em>0.96</em></span><h3>データで検証する</h3><p>勘ではなく数値で意思決定を磨く。</p></li>
                <li className="trait c3" data-reveal style={d(2)}><span className="det">AI-IMPLEMENTED <em>0.97</em></span><h3>AIで仕組み化する</h3><p>得た知見を再現性のある型に変える。</p></li>
              </ul>
            </div>
          </div>
        </section>

        {/* ⑨ SERVICES（AI チップ） */}
        <section className="sec services" id="services" data-stage="c" data-x="0.31" data-xm="0" data-ym="-0.3" data-open="0,1" data-dim="0.85" data-dimm="0.12" data-zoom="1.3" data-zoomm="1.7" data-name="SERVICES">
          <p className="ghost" aria-hidden="true">SERVICES</p>
          <div className="wrap">
            <div className="col">
              <div className="head-row">
                <h2 className="headline h2" data-reveal><span className="ln"><span style={d(0)}>提供するサービス</span></span></h2>
                <a href="/services/" className="more">すべて見る<i>→</i></a>
              </div>
              <ul className="svc">
                {services.map((s, i) => (
                  <li key={s.id} className={i === 0 ? "svc-item open" : "svc-item"} data-reveal style={d(i)}>
                    <button className="svc-head" data-acc aria-expanded={i === 0}>
                      <span className="svc-no">{String(i + 1).padStart(2, "0")}</span>
                      <span className="svc-t"><small>{s.subtitle}</small>{s.title}</span>
                      <i className="pm" />
                    </button>
                    <div className="svc-body">
                      <div>
                        <p>{s.body}</p>
                        <ul>{s.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ⑩ NEWS */}
        <section className="sec news" id="news" data-stage="c" data-x="0.3" data-xm="0" data-open="1,1" data-dim="0.3" data-dimm="0.22" data-zoom="1.1" data-zoomm="1.5" data-name="NEWS">
          <div className="wrap">
            <div className="head-row">
              <h2 className="headline h2 sm" data-reveal><span className="ln"><span style={d(0)}>お知らせ</span></span></h2>
              <a href="/news/" className="more">一覧へ<i>→</i></a>
            </div>
            <ul className="news-list">
              {news.slice(0, 3).map((n, i) => (
                <li key={n.slug} data-reveal style={d(i)}>
                  <a href={`/news/${n.slug}/`}>
                    <time dateTime={n.date}>{n.date}</time>
                    <span className="cat">{n.category}</span>
                    <span className="ttl">{n.title}</span>
                    <i>→</i>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ⑪ CTA（神経網が下から昇る） */}
        <section className="sec cta" id="cta" data-stage="a" data-x="0" data-xm="0" data-y="0.46" data-ym="0.4" data-open="0.75,0.45" data-dim="0.85" data-dimm="0.6" data-zoom="0.6" data-zoomm="0.85" data-name="CONTACT">
          <div className="wrap center">
            <h2 className="cta-title" data-reveal>
              <span className="ln"><span style={d(0)}>次の一手を</span></span>
              <span className="ln"><span style={d(1)}><b className="grad">共に</b></span></span>
            </h2>
            <p className="body center fade" data-reveal style={d(2)}>
              生成AI・マーケティング・WEB戦略のご相談はお気軽に。<br />
              貴社の課題に合わせた最適なアプローチをご提案します。
            </p>
            <div className="actions center fade" data-reveal style={d(3)}>
              <a href="/contact/" className="btn btn-primary btn-lg magnetic">お問合せはこちら<i className="arw">→</i></a>
              <a href={`mailto:${site.email}`} className="btn btn-ghost btn-lg mono magnetic">{site.email}</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer" id="footer">
        <div className="wrap">
          <div className="f-top">
            <div>
              <a href="#top" className="logo" data-link aria-label={`${site.name} トップへ`}>
                <Mark />
                <span>AVANT</span>
              </a>
              <p className="f-tag">{site.tagline}</p>
              <a className="f-mail" href={`mailto:${site.email}`}>{site.email}</a>
            </div>
            <div className="f-office">
              {offices.map((o) => (
                <Fragment key={o.name}>
                  <p className="f-h">{o.name}</p>
                  <p>〒{o.zip} {o.address}</p>
                </Fragment>
              ))}
            </div>
            <nav className="f-nav" aria-label="フッターメニュー">
              <a href="#top" data-link>Home</a>
              <a href="/services/">Services</a>
              <a href="/about/">About</a>
              <a href="/news/">News</a>
              <a href="/access/">Access</a>
              <a href="/contact/">Contact</a>
            </nav>
          </div>
          <p className="copy">© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
        </div>
      </footer>

      <HomeRuntime />
    </>
  );
}
