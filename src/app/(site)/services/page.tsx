import type { Metadata } from "next";
import { Fragment } from "react";
import { ContactCta, PageHero, PageShell, d } from "@/components/site/PageParts";
import { services, site } from "@/lib/site";
import { Phrase } from "@/lib/phrase";

export const metadata: Metadata = {
  title: "サービス",
  description:
    "生成AI活用支援、SNS／インフルエンサーマーケティング、WEB制作・DX化支援。" +
    site.name + `が提供する${services.length}つのサービス領域。`,
};

// サービスごとの英字（区画の名前・後ろの大きな英字）。絵は生成AIで制作（/pages/services/{id}.webp）
const EN: Record<string, { name: string; ghost: string }> = {
  ai: { name: "GENERATIVE AI", ghost: "GENERATIVE AI" },
  sns: { name: "SNS", ghost: "SNS MARKETING" },
  web: { name: "WEB / DX", ghost: "WEB & DX" },
  advisory: { name: "ADVISORY", ghost: "ADVISORY" },
};

const keywords = ["AI Training", "DX", "SNS", "Influencer", "Web", "EC", "Live Commerce", "Branding"];
const no = (i: number) => String(i + 1).padStart(2, "0");

export default function ServicesPage() {
  return (
    <PageShell current="services" robot="services">
      <PageHero
        en="SERVICES"
        title={["事業を前に進める", `${services.length}つのサービス`]}
        lead="生成AIの実装からマーケティング、WEB戦略まで。自社運営で培った実践知をもとに、成果から逆算したソリューションを提供します。"
        crumbs={[{ label: "SERVICES" }]}
      />

      {/* サービスの目次 */}
      <nav className="svc-index" aria-label="サービスの一覧">
        <div className="wrap">
          <ol>
            {services.map((s, i) => (
              <li key={s.id} data-reveal style={d(i)}>
                <a href={`#${s.id}`}>
                  <span className="si-no">{no(i)}</span>
                  <span className="si-t">
                    <Phrase text={s.title} />
                  </span>
                  <i>↓</i>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>

      {/* キーワードの帯（トップと同じ、輪郭だけの英字が流れる） */}
      <div className="marquee-band" aria-hidden="true">
        <div className="marquee">
          <div className="track auto">
            {[0, 1].map((r) =>
              keywords.map((k) => (
                <Fragment key={`${r}-${k}`}>
                  <span>{k}</span>
                  <i>✦</i>
                </Fragment>
              ))
            )}
          </div>
        </div>
      </div>

      {services.map((s, i) => (
        <section key={s.id} id={s.id} className={i % 2 ? "sec svc-sec rev" : "sec svc-sec"} data-name={EN[s.id].name}>
          <span className="ghost" aria-hidden="true">
            {EN[s.id].ghost}
          </span>
          <div className="wrap svc-grid">
            <figure className="svc-fig" data-reveal>
              <div className="svc-img">
                <img data-par src={`/pages/services/${s.id}.webp`} alt="" width={800} height={1200} loading="lazy" decoding="async" />
              </div>
              <figcaption>
                <span>FIG. {no(i)}</span>
                <span>{EN[s.id].name}</span>
              </figcaption>
            </figure>
            <div className="svc-txt">
              <p className="svc-no" data-reveal>
                <span className="p-no">{no(i)}</span>
                <span className="p-en">{EN[s.id].name}</span>
              </p>
              <h2 className="headline sm" data-reveal>
                <span className="ln">
                  <span>
                    <Phrase text={s.title} />
                  </span>
                </span>
              </h2>
              <p className="svc-sub fade" data-reveal style={d(1)}>
                <Phrase text={s.subtitle} />
              </p>
              <p className="body fade" data-reveal style={d(2)}>
                <Phrase text={s.body} />
              </p>
              <ul className="pts">
                {s.points.map((pt, k) => (
                  <li key={pt} data-reveal style={d(k)}>
                    <Phrase text={pt} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ))}

      <ContactCta />
    </PageShell>
  );
}
