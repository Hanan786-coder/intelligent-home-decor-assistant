"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { carpenterSheetHtml } from "@decor/render3d";
import { Header, Icon, Notice } from "../Interface";
import styles from "./sheet.module.css";
import { loadSource, SourceError } from "../view/source";

/** Renders the carpenter sheet (same HTML the phone prints) with a Print / Save as PDF button. */
// Keep screen-only styling inside the preview frame so A4 printing uses the original template.
const previewStyles = `<style media="screen">
body{padding:clamp(12px,3vw,32px);color:#172e2b;overflow-wrap:anywhere}
header{border-color:#145b50;gap:10px;flex-wrap:wrap}
h2{font-size:17px;margin-block:18px 10px}
.meta,figcaption{color:#536561}
th{background:#e2f1eb}
th,td,.piece{border-color:#d7dfdb}
th,td{padding:8px}
.num{background:#145b50}
circle[fill="#7b4a2d"]{fill:#145b50}
.piece{margin-top:16px;padding:12px;border-radius:12px}
figure{min-width:0}figure svg{max-width:100%;height:auto}
@media(max-width:600px){
  .views{flex-direction:column;align-items:center;gap:18px}
  .plan h2{font-size:16px}
  .plan>svg text{font-size:18px}
  table,tbody,tr{display:block}
  thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  tr{display:grid;grid-template-columns:auto 1fr auto;border:1px solid #d7dfdb;border-radius:10px;margin-bottom:10px;overflow:hidden}
  td{display:block;border:none;padding:6px;font-size:13px}
  td:nth-child(-n+2),td:last-child{background:#e2f1eb;font-weight:600}
  td:last-child{grid-area:1 / 3}
  td:last-child::before{content:"× "}
  td:nth-child(3),td:nth-child(4){grid-column:1 / -1;padding-inline:12px}
  td:nth-child(3) br{display:none}
  td:nth-child(3)::before{content:"W × D × H";display:block;font-weight:600;color:#536561}
}
</style>`;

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

  if (error || !html) return <Notice error={error} />;
  const back = token ? "/s/" + encodeURIComponent(token) : "/view" + window.location.hash;
  return (
    <div className={styles.page}>
      <Header>
        <a className="btn" href={back}>
          <Icon name="back" />
          Room view
        </a>
      </Header>
      <main className={"wrap " + styles.preview}>
        <div className={styles.row}>
          <h1>Carpenter sheet</h1>
          <button className="btn primary" onClick={() => frame.current?.contentWindow?.print()}>
            <Icon name="print" />
            Print / Save as PDF{" "}
            <span lang="ur" dir="rtl">
              پرنٹ
            </span>
          </button>
        </div>
        <iframe ref={frame} title="Carpenter sheet" srcDoc={html.replace("</head>", previewStyles + "</head>")} />
      </main>
    </div>
  );
}
