import Link from "next/link";
import { demoProject, encodeProject } from "@decor/scene";

/** The demo design has random ids inside; cache it so the page prerenders once. */
async function demoLink() {
  "use cache";
  return `/view#${encodeProject(demoProject())}`;
}

export default async function Home() {
  const demo = await demoLink();
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "64px 24px", display: "grid", gap: 20 }}>
      <h1 style={{ fontSize: 32, lineHeight: 1.15 }}>Home Décor Assistant</h1>
      <p style={{ color: "var(--muted)" }}>
        Designers share room designs from the phone app as a link. Open the link to walk around the room in 3D and pin
        comments on anything you want changed. No app or account needed.
      </p>
      <p>
        <Link
          href={demo}
          style={{
            display: "inline-block",
            background: "var(--accent)",
            color: "#fff",
            padding: "12px 20px",
            borderRadius: 12,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Open the demo design
        </Link>
      </p>
    <Link href="/photo">Segment a room photo or generate a 3D furniture model →</Link>
    </main>
  );
}
