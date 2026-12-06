// トップページとほかのページで共通に使うページ情報（タイトル・説明・SNS 共有時の表示）
import type { Metadata } from "next";
import { site } from "@/lib/site";

export const baseMetadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} | ${site.tagline}`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  openGraph: {
    title: site.name,
    description: site.description,
    url: site.url,
    siteName: site.name,
    locale: "ja_JP",
    type: "website",
  },
};
