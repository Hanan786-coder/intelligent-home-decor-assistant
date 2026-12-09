import type { Metadata } from "next";
import { Viewer } from "./Viewer";

export const metadata: Metadata = {
  title: "Room design · Home Décor Assistant",
  // Designs are private to whoever has the link.
  robots: { index: false, follow: false },
};

/**
 * The share page. The design itself is in the URL fragment (#...), which the
 * browser never sends to the server, so this page is the same for everyone
 * and the viewer decodes the design on the client.
 */
export default function ViewPage() {
  return <Viewer />;
}
