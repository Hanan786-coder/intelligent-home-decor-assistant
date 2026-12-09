import type { Metadata } from "next";
import { Suspense } from "react";
import { SheetView } from "./SheetView";

export const metadata: Metadata = {
  title: "Carpenter sheet · Home Décor Assistant",
  robots: { index: false, follow: false },
};

/** Printable carpenter sheet: /sheet#<encoded design> or /sheet?t=<share token>. */
export default function SheetPage() {
  return (
    <Suspense fallback={<main style={{ padding: 24 }}>Loading…</main>}>
      <SheetView />
    </Suspense>
  );
}
