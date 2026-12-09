"use client";

// トップ以外のページの動きを起動する（表示はサーバーで書き出した HTML のまま。動きだけを後から付ける）
import { useEffect } from "react";

export default function SiteRuntime({ page }: { page: string }) {
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    import("./runtime.js").then((m) => {
      if (!cancelled) dispose = m.start(page);
    });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [page]);
  return null;
}
