"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { carpenterSheetHtml } from "@decor/render3d";
import { loadSource, SourceError } from "../view/source";

/** Renders the carpenter sheet (same HTML the phone prints) with a Print / Save as PDF button. */
export function SheetView() {
  const token = useSearchParams().get("t");
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    loadSource(token ? { kind: "cloud", token } : { kind: "link", encoded: window.location.hash.slice(1) }).then(
      (l) => setHtml(carpenterSheetHtml(l.project)),
      (e) => setError(e instanceof SourceError ? e.message : "Couldn’t load this design."),
    );
  }, [token]);

  if (error) return <main style={{ padding: 24 }}>{error}</main>;
  if (!html) return <main style={{ padding: 24 }}>Loading…</main>;
  return (
    <main style={{ display: "flex", flexDirection: "column", height: "100dvh" }}>
      <div style={{ display: "flex", gap: 8, padding: 8, borderBottom: "1px solid #ddd", alignItems: "center" }}>
        <button style={{ minHeight: 44, padding: "0 16px", borderRadius: 10 }} onClick={() => frame.current?.contentWindow?.print()}>
          🖨️ Print / Save as PDF · پرنٹ
        </button>
      </div>
      <iframe ref={frame} title="Carpenter sheet" srcDoc={html} style={{ flex: 1, border: 0, background: "#fff" }} />
    </main>
  );
}
