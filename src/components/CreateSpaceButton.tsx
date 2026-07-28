"use client";

import { useEffect, useState } from "react";

export default function CreateSpaceButton() {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6_000);
    void fetch("/api/spaces", {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    }).catch(() => undefined).finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  const createSpace = async () => {
    setCreating(true);
    setError("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch("/api/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: controller.signal,
      });
      const payload = await response.json() as { slug?: string; error?: string };
      if (!response.ok || !payload.slug) {
        setError(payload.error || "创建空间失败");
        return;
      }
      window.location.assign(`/u/${payload.slug}`);
    } catch (requestError) {
      setError(
        requestError instanceof DOMException && requestError.name === "AbortError"
          ? "创建超时，请检查网络后重试"
          : "无法连接服务器，请稍后重试",
      );
    } finally {
      window.clearTimeout(timeout);
      setCreating(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={createSpace}
        disabled={creating}
        className="primary-action !mt-0 disabled:opacity-60"
      >
        {creating ? "正在创建..." : "创建我的空间"}
        {!creating && (
          <svg className="arrow-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M4 10h11M11 6l4 4-4 4" />
          </svg>
        )}
      </button>
      {error && <p role="alert" className="mt-3 text-xs text-red-500">{error}</p>}
    </div>
  );
}
