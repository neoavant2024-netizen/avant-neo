import type { Metadata } from "next";
import { Fragment, type ReactNode } from "react";
import { ContactCta, PageHero, PageShell, SecHead, d } from "@/components/site/PageParts";
import { site, banks, offices } from "@/lib/site";
import { Phrase } from "@/lib/phrase";
import { Addr } from "@/lib/address";

export const metadata: Metadata = {
  title: "会社案内",
  description: `${site.name}の会社概要・企業理念。${site.established}設立。`,
};

const businesses = [
  "生成AI活用 研修・講習サービス",
  "SNS・WEBマーケティング運用支援",
  "インフルエンサーマーケティング運用支援",
  "ライブ配信プロダクション運営",
  "EC事業",
  "海外インバウンド・アウトバウンドマーケティング",
];

const profile: { label: string; value: ReactNode; href?: string }[] = [
  { label: "社名", value: site.name },
  { label: "代表者", value: `代表取締役　${site.ceo}` },
  { label: "設立", value: site.established },
  { label: "資本金", value: site.capital },
  { label: "本社所在地", value: <Addr zip={offices[0].zip} address={offices[0].address} gap="　" /> },
  { label: offices[1].name, value: <Addr zip={offices[1].zip} address={offices[1].address} gap="　" /> },
  {
    label: "取引金融機関",
    // 金融機関の名前の途中では改行しない（「／」の後ろでだけ改行する）
    value: banks.map((b, i) => (
      <Fragment key={b}>
        {i > 0 && (
          <>
            ／<wbr />
          </>
        )}
        <span className="nw">{b}</span>
      </Fragment>
    )),
  },
  { label: "メール", value: site.email, href: `mailto:${site.email}` },
];

export default function AboutPage() {
  return (
    <PageShell current="about" robot="about">
      <PageHero
        en="ABOUT"
        title={["知性を実装する会社"]}
        lead="私たちは、AIという新たな知性を業務プロセスに実装し、マーケティング戦略を最適化するテクノロジー・イノベーション・カンパニーです。"
        crumbs={[{ label: "ABOUT" }]}
      />

      {/* VISION（トップの「理念」と同じ、かぎ括弧の枠） */}
      <section className="sec vision" data-name="VISION">
        <span className="ghost" aria-hidden="true">
          VISION
        </span>
        <div className="wrap">
          <div className="rinen-box" data-reveal>
            <p className="eyebrow center">VISION</p>
            <h2 className="rinen-main sm">
              {/* 読点を置かないので、行ごとに分けて 2 つの文を分ける */}
              <span className="ln">
                <span style={d(0)}>
                  <b className="grad">テクノロジー</b>で<wbr />
                  経営OSを<wbr />
                  アップデートし
                </span>
              </span>
              <span className="ln">
                <span style={d(1)}>
                  <b className="grad">データと<wbr />クリエイティブ</b>で<wbr />
                  顧客との絆を<wbr />
                  デザインする
                </span>
              </span>
            </h2>
            <p className="body center fade" style={d(2)}>
              自らプレイヤーとして市場で得た<strong>実践知</strong>を還元することで、机上の空論ではない、
              <strong>実効性のある戦略</strong>を届けます。
            </p>
          </div>
        </div>
      </section>

      {/* 会社概要 */}
      <section className="sec profile" data-name="PROFILE">
        <div className="wrap">
          <div className="side-grid">
            <SecHead en="PROFILE">会社概要</SecHead>
            <dl className="prof">
              {profile.map((row, i) => (
                <div className="prof-row" key={row.label} data-reveal style={d(i % 4)}>
                  <dt>{row.label}</dt>
                  <dd>{row.href ? <a href={row.href}>{row.value}</a> : row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* 事業内容 */}
      <section className="sec business" data-name="BUSINESS">
        <span className="ghost" aria-hidden="true">
          BUSINESS
        </span>
        <div className="wrap">
          <SecHead en="BUSINESS">事業内容</SecHead>
          <ol className="biz">
            {businesses.map((b, i) => (
              <li key={b} data-reveal style={d(i % 2)}>
                <span className="biz-no">{String(i + 1).padStart(2, "0")}</span>
                <span className="biz-t">
                  <Phrase text={b} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <ContactCta />
    </PageShell>
  );
}
