import type { Metadata } from "next";
import { Suspense } from "react";
import { Notice } from "../Interface";
import { SheetView } from "./SheetView";

export const metadata: Metadata = {
  title: "Carpenter sheet · Home Décor Assistant",
  robots: { index: false, follow: false },
};

/** Printable carpenter sheet: /sheet#<encoded design> or /sheet?t=<share token>. */
export default function SheetPage() {
  return (
    <Suspense fallback={<Notice/>}>
      <SheetView />
    </Suspense>
  );
}
