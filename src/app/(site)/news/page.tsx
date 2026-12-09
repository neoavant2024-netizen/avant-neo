import type { Metadata } from "next";
import { ContactCta, PageHero, PageShell, d } from "@/components/site/PageParts";
import { news, site } from "@/lib/site";
import { Phrase } from "@/lib/phrase";

export const metadata: Metadata = {
  title: "お知らせ",
  description: `${site.name}からのお知らせ・ニュース一覧。`,
};

export default function NewsPage() {
  return (
    <PageShell current="news" robot="news">
      <PageHero en="NEWS" title={["お知らせ"]} crumbs={[{ label: "NEWS" }]} />

      <section className="sec news-sec" data-name="ARCHIVE">
        <div className="wrap">
          <ul className="news-list">
            {news.map((n, i) => (
              <li key={n.slug} data-reveal style={d(i)}>
                <a href={`/news/${n.slug}/`}>
                  <time dateTime={n.date}>{n.date}</time>
                  <span className="cat">{n.category}</span>
                  <span className="ttl">
                    <Phrase text={n.title} />
                  </span>
                  <i>→</i>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ContactCta />
    </PageShell>
  );
}
