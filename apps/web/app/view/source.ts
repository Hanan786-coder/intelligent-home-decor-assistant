import { addSharedComment, getSharedProject, listSharedComments } from "@decor/cloud";
import { decodeProject, makeId, type PinComment, type Project } from "@decor/scene";
import { getDb } from "../../lib/supabase";

/**
 * Where a shared design and its comments come from:
 * - "link": the design is inside the link (#...), comments stay in this browser;
 * - "cloud": the link has a share token, design and comments are in Supabase,
 *   so the designer sees the comments in the app.
 */
export type DesignSource = { kind: "link"; encoded: string } | { kind: "cloud"; token: string };

export interface Loaded {
  project: Project;
  comments: PinComment[];
  addComment(c: Omit<PinComment, "id" | "createdAt">): Promise<PinComment>;
  /** Only for comments kept in this browser; shared comments are managed by the designer. */
  removeComment?(id: string): void;
}

export class SourceError extends Error {}

/** Short stable hash of the link, used to keep each design's comments apart. */
function hashKey(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export async function loadSource(src: DesignSource): Promise<Loaded> {
  if (src.kind === "link") {
    if (!src.encoded) throw new SourceError("This link has no design in it. Ask your designer to share it again.");
    let project: Project;
    try {
      project = decodeProject(src.encoded);
    } catch {
      throw new SourceError("This link is damaged or incomplete. Ask your designer to share it again.");
    }
    const key = `decor.comments.${hashKey(src.encoded)}`;
    const read = () => JSON.parse(localStorage.getItem(key) ?? "[]") as PinComment[];
    return {
      project,
      comments: read(),
      async addComment(c) {
        const full: PinComment = { ...c, id: makeId("c"), createdAt: Date.now() };
        localStorage.setItem(key, JSON.stringify([...read(), full]));
        return full;
      },
      removeComment(id) {
        localStorage.setItem(key, JSON.stringify(read().filter((c) => c.id !== id)));
      },
    };
  }

  const db = getDb();
  if (!db) throw new SourceError("This site isn’t connected to its database yet. Ask your designer for a new link.");
  const [project, comments] = await Promise.all([getSharedProject(db, src.token), listSharedComments(db, src.token)]);
  if (!project) throw new SourceError("This design isn’t shared any more. Ask your designer to share it again.");
  return { project, comments, addComment: (c) => addSharedComment(db, src.token, c) };
}
