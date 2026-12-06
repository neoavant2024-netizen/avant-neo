"use client";

// トップページの動きを起動する（表示はサーバーで書き出した HTML のまま。動きだけを後から付ける）
import { useEffect } from "react";

export default function HomeRuntime() {
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    import("./runtime.js").then((m) => {
      if (!cancelled) dispose = m.start();
    });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);
  return null;
}
