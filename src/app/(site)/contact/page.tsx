import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";
import { PageHero, PageShell, d } from "@/components/site/PageParts";
import { site, offices } from "@/lib/site";
import { Addr } from "@/lib/address";

export const metadata: Metadata = {
  title: "お問合せ",
  description: `${site.name}へのお問合せ。生成AI・マーケティング・WEB戦略のご相談を承ります。`,
};

export default function ContactPage() {
  return (
    <PageShell current="contact" robot="contact">
      <PageHero
        en="CONTACT"
        title={["お問合せ"]}
        lead="サービスに関するご相談・お見積り・取材依頼など、お気軽にお問合せください。"
        crumbs={[{ label: "CONTACT" }]}
      />

      <section className="sec form-sec" data-name="FORM">
        <div className="wrap form-grid">
          <div className="fade" data-reveal>
            <ContactForm />
          </div>
          <aside className="form-side fade" data-reveal style={d(1)}>
            <div>
              <h2 className="eyebrow">EMAIL</h2>
              <a className="side-mail" href={`mailto:${site.email}`}>
                {site.email}
              </a>
            </div>
            <div>
              <h2 className="eyebrow">OFFICES</h2>
              <ul className="side-offices">
                {offices.map((o) => (
                  <li key={o.name}>
                    <b>{o.name}</b>
                    <Addr zip={o.zip} address={o.address} />
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </PageShell>
  );
}
