"use client";

import { useState } from "react";
import { site, contactAccessKey } from "@/lib/site";

type Fields = { name: string; email: string; subject: string; message: string };
type Status = "idle" | "sending" | "sent" | "error";

// 見た目は styles/pages.css の .cf（細い線の入力欄）
const field = "cf-input";

export default function ContactForm() {
  const [f, setF] = useState<Fields>({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [botcheck, setBotcheck] = useState(false); // honeypot
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  const set =
    (k: keyof Fields) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF((prev) => ({ ...prev, [k]: e.target.value }));

  const mailtoFallback = () => {
    const body = `お名前：${f.name}\nメール：${f.email}\n\n${f.message}`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(
      f.subject
    )}&body=${encodeURIComponent(body)}`;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.email.trim() || !f.subject.trim()) {
      setError("氏名・メールアドレス・題名は必須です。");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) {
      setError("メールアドレスの形式をご確認ください。");
      return;
    }
    setError("");
    setStatus("sending");

    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: contactAccessKey,
          subject: `【お問合せ】${f.subject}`,
          from_name: "アヴァント コーポレートサイト",
          name: f.name,
          email: f.email,
          message: f.message || "(本文なし)",
          botcheck, // honeypot（true ならスパムとして拒否）
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setStatus("sent");
      } else {
        setStatus("error");
        setError(
          json?.message
            ? `送信に失敗しました（${json.message}）。`
            : "送信に失敗しました。お手数ですが下記の方法をお試しください。"
        );
      }
    } catch {
      setStatus("error");
      setError(
        "送信サーバーに接続できませんでした。お手数ですが下記の方法をお試しください。"
      );
    }
  };

  if (status === "sent") {
    return (
      <div className="cf-done">
        <p className="cf-done-mark grad">✓</p>
        <h3>送信が完了しました</h3>
        <p>
          お問合せいただきありがとうございます。
          <br />
          内容を確認のうえ、担当者よりご連絡いたします。
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="cf" noValidate>
      <div className="cf-2">
        <label className="cf-field">
          <span className="cf-label">
            氏名 <span className="req">*</span>
          </span>
          <input className={field} value={f.name} onChange={set("name")} placeholder="山田 太郎" autoComplete="name" />
        </label>
        <label className="cf-field">
          <span className="cf-label">
            メールアドレス <span className="req">*</span>
          </span>
          <input
            className={field}
            value={f.email}
            onChange={set("email")}
            placeholder="you@example.com"
            inputMode="email"
            autoComplete="email"
          />
        </label>
      </div>

      <label className="cf-field">
        <span className="cf-label">
          題名 <span className="req">*</span>
        </span>
        <input className={field} value={f.subject} onChange={set("subject")} placeholder="お問合せの件名" />
      </label>

      <label className="cf-field">
        <span className="cf-label">
          メッセージ本文 <span className="opt">(任意)</span>
        </span>
        <textarea className={`${field} cf-area`} value={f.message} onChange={set("message")} placeholder="ご相談内容をご記入ください。" />
      </label>

      {/* honeypot（人間には非表示） */}
      <input
        type="checkbox"
        tabIndex={-1}
        autoComplete="off"
        checked={botcheck}
        onChange={(e) => setBotcheck(e.target.checked)}
        className="cf-hp"
        aria-hidden
      />

      {error && (
        <div className="cf-error" role="alert">
          {error}
          {status === "error" && (
            <button type="button" onClick={mailtoFallback}>
              メールソフトで送る
            </button>
          )}
        </div>
      )}

      <button type="submit" disabled={status === "sending"} className="btn btn-primary btn-lg magnetic cf-submit">
        {status === "sending" ? "送信中…" : "この内容で送信する"}
        <i className="arw">→</i>
      </button>

      <p className="cf-note">
        ※ 送信内容は<wbr /> {site.email} <wbr />宛に<wbr />送信されます。
      </p>
    </form>
  );
}
