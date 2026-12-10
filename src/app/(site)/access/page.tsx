import type { Metadata } from "next";
import { ContactCta, PageHero, PageShell, SecHead, d } from "@/components/site/PageParts";
import { offices, site } from "@/lib/site";
import { Addr } from "@/lib/address";

export const metadata: Metadata = {
  title: "アクセス",
  description: `${site.name}の本社・東京拠点へのアクセス情報。`,
};

// 拠点ごとの英字（区画の名前・後ろの大きな英字）
const EN = ["HEAD OFFICE", "TOKYO"];

export default function AccessPage() {
  return (
    <PageShell current="access" robot="access">
      <PageHero
        en="ACCESS"
        title={["アクセス"]}
        lead="栃木県宇都宮市に本社、東京都足立区に東京拠点を構えています。お越しの際は事前にお問合せください。"
        crumbs={[{ label: "ACCESS" }]}
      />

      {offices.map((o, i) => {
        const query = encodeURIComponent(`〒${o.zip} ${o.address}`);
        return (
          <section key={o.name} className={i % 2 ? "sec office rev" : "sec office"} data-name={EN[i]}>
            <span className="ghost" aria-hidden="true">
              {EN[i]}
            </span>
            <div className="wrap office-grid">
              <div className="office-txt">
                <SecHead en={`OFFICE ${String(i + 1).padStart(2, "0")}`}>{o.name}</SecHead>
                <dl className="prof compact">
                  <div className="prof-row" data-reveal style={d(0)}>
                    <dt>住所</dt>
                    <dd>
                      〒{o.zip}
                      <br />
                      <Addr address={o.address} />
                    </dd>
                  </div>
                  {o.note && (
                    <div className="prof-row" data-reveal style={d(1)}>
                      <dt>目印</dt>
                      <dd>{o.note}</dd>
                    </div>
                  )}
                  <div className="prof-row" data-reveal style={d(2)}>
                    <dt>駐車場</dt>
                    <dd>{o.parking}</dd>
                  </div>
                </dl>
                <a className="more map-link" href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noopener noreferrer">
                  Googleマップで開く<i>→</i>
                </a>
              </div>
              <figure className="office-map" data-reveal>
                <iframe title={`${o.name}の地図`} src={`https://maps.google.com/maps?q=${query}&z=16&output=embed`} loading="lazy" />
              </figure>
            </div>
          </section>
        );
      })}

      <ContactCta />
    </PageShell>
  );
}
