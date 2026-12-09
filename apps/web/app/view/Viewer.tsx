"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DesignView } from "@decor/render3d";
import { area, decodeProject, findEntry, getFinish, makeId, t, wallLengths, type Lang, type Project } from "@decor/scene";
import styles from "./viewer.module.css";

interface PinComment {
  id: string;
  author: string;
  text: string;
  point: { x: number; y: number; z: number };
  itemId: string | null;
  createdAt: number;
}

interface Draft {
  point: { x: number; y: number; z: number };
  itemId: string | null;
}

/** Short stable hash of the share link, used to keep each design's comments apart. */
function hashKey(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const CLICK_SLOP = 6;

export function Viewer() {
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storageKey, setStorageKey] = useState("");
  const [comments, setComments] = useState<PinComment[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftText, setDraftText] = useState("");
  const [author, setAuthor] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null);
  const [lang, setLang] = useState<Lang>("en");

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<DesignView | null>(null);
  const pinEls = useRef(new Map<string, HTMLElement>());
  const draftEl = useRef<HTMLDivElement>(null);
  const commentsRef = useRef(comments);
  commentsRef.current = comments;
  const draftRef = useRef(draft);
  draftRef.current = draft;

  // ----- Read the design from the URL fragment -----
  useEffect(() => {
    const load = () => {
      const hash = window.location.hash.slice(1);
      if (!hash) {
        setError("This link has no design in it. Ask your designer to share it again.");
        return;
      }
      try {
        const p = decodeProject(hash);
        const key = `decor.comments.${hashKey(hash)}`;
        setProject(p);
        setStorageKey(key);
        setError(null);
        setComments(JSON.parse(localStorage.getItem(key) ?? "[]") as PinComment[]);
        setAuthor(localStorage.getItem("decor.author") ?? "");
      } catch {
        setError("This link is damaged or incomplete. Ask your designer to share it again.");
      }
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  const focused = comments.find((c) => c.id === focusId);
  const highlightId = focused?.itemId ?? draft?.itemId ?? null;

  // ----- 3D view -----
  useEffect(() => {
    if (!project || !canvasRef.current || !wrapRef.current) return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
      setError("Your browser can't show 3D (WebGL2 is off or not supported).");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const view = new DesignView(renderer, { shadows: true });
    viewRef.current = view;
    const resize = () => view.setSize(wrap.clientWidth, wrap.clientHeight);
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let raf = 0;
    const loop = (time: number) => {
      view.render(time);
      // Keep the comment pins glued to their 3D points.
      for (const c of commentsRef.current) {
        const el = pinEls.current.get(c.id);
        if (!el) continue;
        const s = view.toScreen(c.point);
        el.style.transform = `translate(${s.x}px, ${s.y}px)`;
        el.style.display = s.visible ? "" : "none";
      }
      const d = draftRef.current;
      if (d && draftEl.current) {
        const s = view.toScreen(d.point);
        draftEl.current.style.transform = `translate(${s.x}px, ${s.y}px)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      view.dispose();
      viewRef.current = null;
    };
  }, [project]);

  useEffect(() => {
    if (project) viewRef.current?.update({ project, issues: [], selectedId: highlightId, measurements: false });
  }, [project, highlightId]);

  // ----- Pointer input: drag to turn, right-drag / shift-drag / two fingers to move, wheel or pinch to zoom, click to comment -----
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: 0, pinch: 0, midX: 0, midY: 0, pan: false });

  const local = (e: { clientX: number; clientY: number }) => {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    gesture.current.moved = 0;
    gesture.current.pan = e.button === 2 || e.shiftKey;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      gesture.current.midX = (a.x + b.x) / 2;
      gesture.current.midY = (a.y + b.y) / 2;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const view = viewRef.current;
    if (!view) return;
    const p = local(e);
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      // Hover: name and size of the piece under the cursor.
      const id = view.pickItem(p.x, p.y);
      const it = id ? project?.items.find((i) => i.id === id) : undefined;
      const entry = it ? findEntry(it.catalogId) : undefined;
      setHover(entry ? { x: p.x, y: p.y, text: `${lang === "ur" ? entry.nameUr : entry.name} · ${Math.round(entry.width * 100)}×${Math.round(entry.depth * 100)} cm` } : null);
      return;
    }
    pointers.current.set(e.pointerId, p);
    gesture.current.moved += Math.hypot(p.x - prev.x, p.y - prev.y);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const g = gesture.current;
      if (g.pinch > 0) view.zoom(dist / g.pinch);
      view.pan(midX - g.midX, midY - g.midY);
      Object.assign(g, { pinch: dist, midX, midY });
    } else if (gesture.current.pan) {
      view.pan(p.x - prev.x, p.y - prev.y);
    } else {
      view.orbit(p.x - prev.x, p.y - prev.y);
    }
    setHover(null);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const wasSingle = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (wasSingle && gesture.current.moved < CLICK_SLOP && e.button === 0 && viewRef.current) {
      const p = local(e);
      const hit = viewRef.current.pickSurface(p.x, p.y);
      if (hit) {
        setDraft({ point: hit.point, itemId: hit.itemId });
        setFocusId(null);
      }
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    viewRef.current?.zoom(Math.exp(-e.deltaY * 0.0015));
  };

  // ----- Comments (saved in this browser until the backend arrives) -----
  const saveComments = (list: PinComment[]) => {
    setComments(list);
    localStorage.setItem(storageKey, JSON.stringify(list));
  };
  const post = () => {
    if (!draft || !draftText.trim()) return;
    const c: PinComment = { id: makeId("c"), author: author.trim() || "Client", text: draftText.trim(), point: draft.point, itemId: draft.itemId, createdAt: Date.now() };
    localStorage.setItem("decor.author", author.trim());
    saveComments([...comments, c]);
    setDraft(null);
    setDraftText("");
    setFocusId(c.id);
  };

  const itemLabel = (id: string | null) => {
    if (!id) return lang === "ur" ? "کمرہ" : "Room";
    const it = project?.items.find((i) => i.id === id);
    const e = it ? findEntry(it.catalogId) : undefined;
    return e ? (lang === "ur" ? e.nameUr : e.name) : "";
  };

  const summary = useMemo(() => {
    if (!project) return null;
    const lens = wallLengths(project.room);
    return {
      area: area(project.room.polygon).toFixed(1),
      size: lens.length === 4 ? `${lens[0].toFixed(2)} × ${lens[1].toFixed(2)} m` : `${lens.length} walls`,
      height: project.room.height.toFixed(2),
    };
  }, [project]);

  if (error) {
    return (
      <main className={styles.message}>
        <h1>Can’t open this design</h1>
        <p>{error}</p>
      </main>
    );
  }
  if (!project || !summary) return <main className={styles.message}>Loading…</main>;

  const rtl = lang === "ur";
  return (
    <div className={styles.layout}>
      <div
        ref={wrapRef}
        className={styles.stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onPointerLeave={() => setHover(null)}
        onWheel={onWheel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-label="3D view of the room design. Drag to look around; click to pin a comment." />
        {comments.map((c, i) => (
          <button
            key={c.id}
            ref={(el) => {
              if (el) pinEls.current.set(c.id, el);
              else pinEls.current.delete(c.id);
            }}
            className={`${styles.pin} ${c.id === focusId ? styles.pinActive : ""}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setFocusId(c.id === focusId ? null : c.id)}
            aria-label={`Comment ${i + 1} by ${c.author}: ${c.text}`}
          >
            <span>{i + 1}</span>
          </button>
        ))}
        {draft ? <div ref={draftEl} className={`${styles.pin} ${styles.pinDraft}`} aria-hidden><span>+</span></div> : null}
        {hover ? (
          <div className={styles.tooltip} style={{ left: hover.x + 14, top: hover.y + 14 }}>
            {hover.text}
          </div>
        ) : null}
        <div className={styles.toolbar}>
          <button onClick={() => viewRef.current?.resetCamera()}>⌂ {t("resetView", lang)}</button>
          <button onClick={() => viewRef.current?.topView()}>▦ {lang === "ur" ? "اوپر سے" : "Top view"}</button>
        </div>
        <p className={styles.hint}>
          {lang === "ur" ? "گھمانے کے لیے کھینچیں · زوم کے لیے اسکرول کریں" : "Drag to look around · scroll or pinch to zoom · right-drag to move"}
        </p>
      </div>

      <aside className={styles.side} dir={rtl ? "rtl" : "ltr"} lang={lang}>
        <header className={styles.sideHead}>
          <div>
            <h1>{project.name}</h1>
            <p className={styles.muted}>
              {summary.size} · {summary.area} m² · {lang === "ur" ? "اونچائی" : "height"} {summary.height} m
            </p>
          </div>
          <button className={styles.langBtn} onClick={() => setLang(rtl ? "en" : "ur")}>
            {t("language", lang)}
          </button>
        </header>

        {draft ? (
          <section className={styles.card}>
            <h2>
              📌 {itemLabel(draft.itemId)}
            </h2>
            <label className={styles.field}>
              <span>{t("yourName", lang)}</span>
              <input value={author} onChange={(e) => setAuthor(e.target.value)} />
            </label>
            <label className={styles.field}>
              <span>{t("comments", lang)}</span>
              <textarea
                autoFocus
                rows={3}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={lang === "ur" ? "مثلاً: ہلکا رنگ" : "e.g. lighter colour"}
              />
            </label>
            <div className={styles.row}>
              <button className={styles.primary} onClick={post} disabled={!draftText.trim()}>
                {t("post", lang)}
              </button>
              <button onClick={() => setDraft(null)}>{t("cancel", lang)}</button>
            </div>
          </section>
        ) : (
          <p className={styles.tip}>👆 {t("addComment", lang)}</p>
        )}

        <section>
          <h2>
            {t("comments", lang)} ({comments.length})
          </h2>
          <ol className={styles.list}>
            {comments.map((c, i) => (
              <li key={c.id} className={c.id === focusId ? styles.focused : ""}>
                <button className={styles.listBtn} onClick={() => setFocusId(c.id === focusId ? null : c.id)}>
                  <span className={styles.num}>{i + 1}</span>
                  <span>
                    <strong>{c.author}</strong> · {itemLabel(c.itemId)}
                    <br />
                    {c.text}
                  </span>
                </button>
                <button className={styles.remove} aria-label={`${t("delete", lang)} ${i + 1}`} onClick={() => saveComments(comments.filter((x) => x.id !== c.id))}>
                  ✕
                </button>
              </li>
            ))}
          </ol>
          <p className={styles.muted}>
            {lang === "ur"
              ? "تبصرے ابھی صرف اسی براؤزر میں محفوظ ہیں۔"
              : "Comments are saved in this browser for now. Sending them to the designer comes with the next update."}
          </p>
        </section>

        <section>
          <h2>{t("furniture", lang)}</h2>
          <ul className={styles.list}>
            {project.items.map((it) => {
              const e = findEntry(it.catalogId);
              if (!e) return null;
              const fin = getFinish(it.finish);
              return (
                <li key={it.id}>
                  <span className={styles.swatch} style={{ background: fin.color }} aria-hidden />
                  <span>
                    {lang === "ur" ? e.nameUr : e.name}
                    <span className={styles.muted}>
                      {" "}
                      · {Math.round(e.width * 100)}×{Math.round(e.depth * 100)}×{Math.round(e.height * 100)} cm · {lang === "ur" ? fin.nameUr : fin.name}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className={styles.muted}>⚠️ {t("checkWithTape", lang)}</p>
        </section>
      </aside>
    </div>
  );
}
