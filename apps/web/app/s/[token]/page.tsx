import type { Metadata } from "next";
import { Suspense } from "react";
import { Notice } from "../../Interface";
import { Viewer } from "../../view/Viewer";

export const metadata: Metadata = {
  title: "Room design · Home Décor Assistant",
  robots: { index: false, follow: false },
};

/**
 * Share link backed by Supabase: /s/<token>. The design and comments are
 * loaded in the browser through the share functions, so turning sharing off
 * in the app takes effect immediately.
 */
export default function SharedPage({ params }: { params: Promise<{ token: string }> }) {
  // The token is only known per request, so it's read inside a Suspense boundary.
  return (
    <Suspense fallback={<Notice/>}>
      <SharedViewer params={params} />
    </Suspense>
  );
}

async function SharedViewer({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <Viewer token={token} />;
}
