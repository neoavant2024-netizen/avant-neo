import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactCta, PageHero, PageShell } from "@/components/site/PageParts";
import { news } from "@/lib/site";
import { Phrase } from "@/lib/phrase";

export function generateStaticParams() {
  return news.map((n) => ({ slug: n.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = news.find((n) => n.slug === slug);
  return { title: item ? item.title : "お知らせ" };
}

export default async function NewsDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = news.find((n) => n.slug === slug);
  if (!item) notFound();

  return (
    <PageShell current="news" robot="article">
      {/* 記事の題名は毎回変わるため、明朝体（使う字だけを用意している）ではなくゴシック体で出す */}
      <PageHero
        en="NEWS"
        title={[item.title]}
        sans
        crumbs={[{ label: "NEWS", href: "/news/" }, { label: item.date }]}
        meta={
          <p className="ph-meta" data-reveal>
            <time dateTime={item.date}>{item.date}</time>
            <span className="cat">{item.category}</span>
          </p>
        }
      />

      <section className="sec article" data-name="ARTICLE">
        <div className="wrap">
          <div className="art-body fade" data-reveal>
            <p>
              <Phrase text={item.body} />
            </p>
          </div>
          <a className="more back" href="/news/">
            <i>←</i>お知らせ一覧へ
          </a>
        </div>
      </section>

      <ContactCta />
    </PageShell>
  );
}
