import type { NextRequest } from "next/server";
import { getSharedProject } from "@decor/cloud";
import { furnitureToGLB } from "@decor/render3d";
import { decodeProject, type Project } from "@decor/scene";
import { getDb } from "../../../lib/supabase";

/**
 * The design's furniture as a GLB model for Google Scene Viewer (AR):
 *   /api/ar?t=<share token>   design from Supabase (respects sharing on/off)
 *   /api/ar?d=<encoded>       design inside the URL (no backend)
 * Only furniture shapes and colours are sent back; no room scan or images.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t");
  const encoded = request.nextUrl.searchParams.get("d");
  let project: Project | null = null;
  try {
    if (token) {
      const db = getDb();
      project = db ? await getSharedProject(db, token) : null;
    } else if (encoded && encoded.length < 200_000) {
      project = decodeProject(encoded);
    }
  } catch {
    project = null;
  }
  if (!project) return new Response("Design not found", { status: 404 });

  const glb = furnitureToGLB(project);
  return new Response(glb, {
    headers: {
      "Content-Type": "model/gltf-binary",
      "Content-Disposition": 'inline; filename="design.glb"',
      // Scene Viewer fetches the model itself; designs change, so don't cache for long.
      "Cache-Control": "private, max-age=60",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
