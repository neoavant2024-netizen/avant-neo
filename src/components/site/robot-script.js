// ほかのページの案内ロボットの台本（区画の data-name ごと）
// x は画面の横の位置（0〜1）、yaw は体の向き。acts の書き方は bots/director.js と同じ。
// 吹き出しの文には句読点を付けない。スマホでは話さず、最初の区画で手を振るだけ（director の smallQuiet）
const CONTACT = { x: 0.88, yaw: -0.2, acts: [["say", "お気軽にご相談ください", "/contact/", "お問合せへ"], ["wave", 3], ["wait", 0.8], ["jump"]] };

export const PAGE_SCRIPTS = {
  services: {
    SERVICES: { x: 0.9, yaw: -0.25, acts: [["say", "4つのサービスをご紹介します"], ["wave", 2.8]] },
    "GENERATIVE AI": { x: 0.92, yaw: -0.35, acts: [["say", "AIで映像もシステムもつくります"], ["present", 3.2, -1]] },
    SNS: { x: 0.92, yaw: -0.35, acts: [["say", "SNSの運用をまるごとお任せください"], ["present", 3.2, -1]] },
    "WEB / DX": { x: 0.92, yaw: -0.35, acts: [["say", "ホームページとDXでお手伝いします"], ["point", 3]] },
    ADVISORY: { x: 0.92, yaw: -0.35, acts: [["say", "社外の技術パートナーとして伴走します"], ["present", 3.2, -1]] },
    CONTACT,
  },
  about: {
    ABOUT: { x: 0.9, yaw: -0.25, acts: [["say", "アヴァントについてご案内します"], ["wave", 2.8]] },
    VISION: { x: 0.9, yaw: -0.3, acts: [["say", "目指している姿です"], ["present", 3.2, -1]] },
    PROFILE: { x: 0.92, yaw: -0.35, acts: [["say", "会社の概要です"], ["present", 3, -1]] },
    BUSINESS: { x: 0.92, yaw: -0.35, acts: [["say", "6つの事業を展開しています"], ["point", 3]] },
    CONTACT,
  },
  news: {
    NEWS: { x: 0.9, yaw: -0.25, acts: [["say", "最新のお知らせです"], ["wave", 2.8]] },
    ARCHIVE: { x: 0.92, yaw: -0.35, acts: [["present", 3, -1]] },
    CONTACT,
  },
  article: {
    NEWS: { x: 0.9, yaw: -0.25, acts: [["say", "お知らせの詳細です"], ["wave", 2.8]] },
    ARTICLE: { x: 0.92, yaw: -0.35, acts: [["say", "一覧へも戻れます", "/news/", "お知らせ一覧へ"], ["present", 3, -1]] },
    CONTACT,
  },
  access: {
    ACCESS: { x: 0.9, yaw: -0.25, acts: [["say", "本社と拠点をご案内します"], ["wave", 2.8]] },
    "HEAD OFFICE": { x: 0.93, yaw: -0.35, acts: [["say", "本社はこちらです"], ["point", 3]] },
    UTSUNOMIYA: { x: 0.93, yaw: -0.35, acts: [["say", "宇都宮拠点はこちらです"], ["point", 3]] },
    CONTACT,
  },
  contact: {
    CONTACT: { x: 0.9, yaw: -0.25, acts: [["say", "ご相談をお待ちしています"], ["wave", 2.8]] },
    // スマホでは入力欄に重なるので、入力の区画に来たら画面の外へ出ていく
    FORM: { x: 0.93, yaw: -0.35, acts: [["say", "こちらのフォームから送れます"], ["point", 3]], sm: [["leave"]] },
  },
};
