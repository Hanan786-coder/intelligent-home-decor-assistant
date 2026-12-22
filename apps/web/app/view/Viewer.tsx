"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DesignView } from "@decor/render3d";
import {
  area,
  arModelUrl,
  encodeProject,
  findEntry,
  getFinish,
  sceneViewerIntent,
  t,
  wallLengths,
  type Lang,
  type PinComment,
  type Project,
} from "@decor/scene";
import { loadSource, SourceError, type DesignSource, type Loaded } from "./source";
import { Header, Icon, Notice } from "../Interface";
import styles from "./viewer.module.css";

interface Draft {
  point: { x: number; y: number; z: number };
  itemId: string | null;
}

const CLICK_SLOP = 6;
// Leave space around the room in narrow portrait viewports.
function viewScale(wrap: HTMLElement) {
  return Math.min(1, Math.max(0.55, wrap.clientWidth / Math.max(1, wrap.clientHeight)));
}

/** Without `token`, the design is read from the link's #fragment. */
export function Viewer({ token }: { token?: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [store, setStore] = useState<Loaded | null>(null);
  const [posting, setPosting] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [comments, setComments] = useState<PinComment[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftText, setDraftText] = useState("");
  const [author, setAuthor] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null);
  const [panel, setPanel] = useState<"comments" | "furniture">("comments");
  const [lang, setLang] = useState<Lang>("en");

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<DesignView | null>(null);
  const pinEls = useRef(new Map<string, HTMLElement>());
  const draftEl = useRef<HTMLDivElement>(null);
  const commentsRef = useRef(comments);
  const draftRef = useRef(draft);
  useEffect(() => {
    commentsRef.current = comments;
    draftRef.current = draft;
  }, [comments, draft]);

  // ----- Load the design: from the link's #fragment, or by share token -----
  useEffect(() => {
    let alive = true;
    const load = () => {
      const src: DesignSource = token
        ? { kind: "cloud", token }
        : { kind: "link", encoded: window.location.hash.slice(1) };
      loadSource(src).then(
        (l) => {
          if (!alive) return;
          setIsAndroid(/Android/i.test(navigator.userAgent));
          try {
            setAuthor(localStorage.getItem("decor.author") ?? "");
          } catch {
            /* private browser */
          }
          setStore(l);
          setProject(l.project);
          setComments(l.comments);
          setError(null);
        },
        (e) =>
          alive &&
          setError(
            e instanceof SourceError ? e.message : "Couldn’t load this design. Check your connection and try again.",
          ),
      );
    };
    load();
    if (!token) window.addEventListener("hashchange", load);
    return () => {
      alive = false;
      window.removeEventListener("hashchange", load);
    };
  }, [token]);

  // A token is checked again even when the comment list has not changed.
  useEffect(() => {
    if (!token || !store || posting) return;
    let alive = true;
    let busy = false;
    async function refresh() {
      if (!token || busy || document.hidden) return;
      busy = true;
      try {
        const next = await loadSource({ kind: "cloud", token });
        if (!alive) return;
        setComments(next.comments);
        setProject((old) => (JSON.stringify(old) === JSON.stringify(next.project) ? old : next.project));
      } catch (e) {
        if (alive && e instanceof SourceError) {
          setStore(null);
          setComments([]);
          setProject(null);
          setDraft(null);
          setError(e.message);
        }
      } finally {
        busy = false;
      }
    }
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [token, store, posting]);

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
      const id = requestAnimationFrame(() => setError("Your browser can't show 3D (WebGL2 is off or not supported)."));
      return () => cancelAnimationFrame(id);
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const view = new DesignView(renderer, { shadows: true });
    viewRef.current = view;
    view.update({ project, issues: [], selectedId: null, measurements: false });
    let scale = 1;
    const resize = () => {
      view.setSize(wrap.clientWidth, wrap.clientHeight);
      const next = viewScale(wrap);
      if (next !== scale) view.zoom(next / scale);
      scale = next;
    };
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
      gesture.current.moved = CLICK_SLOP;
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
      setHover(
        entry
          ? {
              x: p.x,
              y: p.y,
              text: `${lang === "ur" ? entry.nameUr : entry.name} · ${Math.round(entry.width * 100)}×${Math.round(entry.depth * 100)} cm`,
            }
          : null,
      );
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
        setPanel("comments");
        setDraft({ point: hit.point, itemId: hit.itemId });
        setFocusId(null);
      }
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    viewRef.current?.zoom(Math.exp(-e.deltaY * 0.0015));
  };

  // ----- Comments -----
  const post = async () => {
    if (!draft || !draftText.trim() || !store || posting) return;
    setPosting(true);
    try {
      localStorage.setItem("decor.author", author.trim());
      const c = await store.addComment({
        author: author.trim() || "Client",
        text: draftText.trim(),
        point: draft.point,
        itemId: draft.itemId,
      });
      setComments((list) => [...list.filter((x) => x.id !== c.id), c]);
      setDraft(null);
      setDraftText("");
      setFocusId(c.id);
    } catch {
      alert(
        lang === "ur" ? "تبصرہ محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔" : "Couldn’t save your comment. Please try again.",
      );
    } finally {
      setPosting(false);
    }
  };

  // Links to the AR preview and carpenter sheet carry the same design reference as this page.
  const designRef = () => (token ? { token } : { encoded: project ? encodeProject(project) : "" });
  const openAR = () => {
    if (!project) return;
    const model = arModelUrl(window.location.origin, designRef());
    window.location.href = sceneViewerIntent(model, project.name, window.location.href);
  };
  const sheetHref = () => {
    const r = designRef();
    return r.token ? `/sheet?t=${encodeURIComponent(r.token)}` : `/sheet#${r.encoded}`;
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

  if (error || !project || !summary) return <Notice error={error} />;
  const rtl = lang === "ur";
  function changeView(mode: "top" | "reset") {
    const view = viewRef.current;
    const wrap = wrapRef.current;
    if (!view || !wrap) return;
    view.resetCamera();
    if (mode === "top") view.topView();
    view.zoom(viewScale(wrap));
  }
  return (
    <div className={styles.page}>
      <Header>
        <div className={styles.headActions}>
          <button className="btn" onClick={() => setLang(rtl ? "en" : "ur")}>
            {t("language", lang)}
          </button>
          {isAndroid && (
            <button className="btn" onClick={openAR} aria-label={t("arPreview", lang)}>
              <Icon name="cube" />
              <span>{t("arPreview", lang)}</span>
            </button>
          )}
          <a
            className="btn primary"
            href={sheetHref()}
            target="_blank"
            rel="noopener"
            aria-label={t("carpenterSheet", lang)}
          >
            <Icon name="pdf" />
            <span>{t("carpenterSheet", lang)}</span>
          </a>
        </div>
      </Header>
      <main className={"wrap " + styles.layout}>
        <section className={styles.room} aria-label={rtl ? "کمرہ" : "Room view"}>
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
            <canvas
              ref={canvasRef}
              className={styles.canvas}
              aria-label="3D view of the room design. Drag to look around; click to pin a comment."
            />
            {comments.map((c, i) => (
              <button
                key={c.id}
                ref={(el) => {
                  if (el) pinEls.current.set(c.id, el);
                  else pinEls.current.delete(c.id);
                }}
                className={`${styles.pin} ${c.id === focusId ? styles.pinActive : ""}`}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={() => {
                  setPanel("comments");
                  setFocusId(c.id === focusId ? null : c.id);
                }}
                aria-label={`Comment ${i + 1} by ${c.author}: ${c.text}`}
              >
                <span>{i + 1}</span>
              </button>
            ))}
            {draft ? (
              <div ref={draftEl} className={`${styles.pin} ${styles.pinDraft}`} aria-hidden>
                <span>+</span>
              </div>
            ) : null}
            {hover ? (
              <div
                className={styles.tooltip}
                style={{ left: hover.x, top: hover.y, transform: "translate(-50%, -130%)" }}
              >
                {hover.text}
              </div>
            ) : null}
          </div>
          <div role="group" aria-label={rtl ? "منظر" : "View controls"} className={styles.toolbar}>
            <button title={rtl ? "اوپر سے" : "Top view"} onClick={() => changeView("top")}>
              <Icon name="top" />
            </button>
            <button title={t("resetView", lang)} onClick={() => changeView("reset")}>
              <Icon name="reset" />
            </button>
            <button title={rtl ? "بڑا کریں" : "Zoom in"} onClick={() => viewRef.current?.zoom(1.18)}>
              <Icon name="plus" />
            </button>
            <button title={rtl ? "چھوٹا کریں" : "Zoom out"} onClick={() => viewRef.current?.zoom(1 / 1.18)}>
              <Icon name="minus" />
            </button>
          </div>
          <p className={styles.hint}>
            {rtl ? (
              "گھمانے کے لیے کھینچیں · زوم کے لیے اسکرول کریں"
            ) : (
              <>
                Drag to rotate · Pinch or scroll to zoom<span> · Right-drag to pan</span>
              </>
            )}
          </p>
        </section>
        <aside className={styles.side} dir={rtl ? "rtl" : "ltr"} lang={lang}>
          <div className={styles.sideHead}>
            <h1 dir="auto">{project.name}</h1>
            <dl>
              {[
                [rtl ? "رقبہ" : "Floor area", summary.area + " m²"],
                [rtl ? "پیمائش" : "Room size", summary.size],
                [rtl ? "اونچائی" : "Height", summary.height + " m"],
              ].map(([title, val]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd dir="ltr">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={styles.switcher}>
            <button aria-pressed={panel === "comments"} onClick={() => setPanel("comments")}>
              <Icon name="comment" size={17} />
              {t("comments", lang)} <span aria-live="polite">{comments.length}</span>
            </button>
            <button aria-pressed={panel === "furniture"} onClick={() => setPanel("furniture")}>
              <Icon name="sofa" size={17} />
              {t("furniture", lang)} <span>{project.items.length}</span>
            </button>
          </div>
          {panel === "comments" ? (
            <div className={styles.body}>
              {draft ? (
                <section className={styles.card}>
                  <h2>
                    <Icon name="pin" /> {itemLabel(draft.itemId)}
                  </h2>
                  <label className="field">
                    <span>{t("yourName", lang)}</span>
                    <input value={author} onChange={(e) => setAuthor(e.target.value)} />
                  </label>
                  <label className="field">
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
                    <button className={styles.primary} onClick={post} disabled={!draftText.trim() || posting}>
                      {posting ? "…" : t("post", lang)}
                    </button>
                    <button
                      disabled={posting}
                      onClick={() => {
                        setDraft(null);
                        setDraftText("");
                      }}
                    >
                      {t("cancel", lang)}
                    </button>
                  </div>
                </section>
              ) : (
                <div>
                  <p className={styles.tip}>
                    <Icon name="pin" />
                    {t("addComment", lang)}
                  </p>
                  <label className="field">
                    {rtl ? "تبصرے کے لیے جگہ منتخب کریں" : "Choose a comment location"}
                    <select
                      value=""
                      onChange={(e) => {
                        const item = project.items.find((i) => i.id === e.target.value);
                        const point = item ?? project.room.polygon[0];
                        setDraft({ itemId: item?.id ?? null, point: { x: point.x, y: 0, z: point.z } });
                      }}
                    >
                      <option value="" disabled>
                        {rtl ? "منتخب کریں" : "Select…"}
                      </option>
                      <option value="room">{itemLabel(null)}</option>
                      {project.items.map((it, i) => (
                        <option key={it.id} value={it.id}>
                          {i + 1}. {itemLabel(it.id)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <section>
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
                      {store?.removeComment ? (
                        <button
                          className={styles.remove}
                          aria-label={`${t("delete", lang)} ${i + 1}`}
                          onClick={() => {
                            if (!confirm(rtl ? "تبصرہ حذف کریں؟" : "Delete this comment?")) return;
                            store.removeComment?.(c.id);
                            setComments((list) => list.filter((x) => x.id !== c.id));
                          }}
                        >
                          <Icon name="trash" size={18} />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ol>
                <p className={styles.muted}>
                  {token
                    ? lang === "ur"
                      ? "آپ کے ڈیزائنر یہ تبصرے ایپ میں دیکھتے ہیں۔"
                      : "Your designer sees these comments in the app."
                    : lang === "ur"
                      ? "یہ تبصرے صرف اسی براؤزر میں محفوظ ہیں۔ انہیں ڈیزائنر تک بھیجنے کے لیے ان سے کلاؤڈ لنک مانگیں۔"
                      : "These comments are saved in this browser only. To send them to your designer, ask them for a cloud share link."}
                </p>
              </section>
            </div>
          ) : (
            <section className={styles.body}>
              {!project.items.length && (
                <p>{rtl ? "اس کمرے میں کوئی فرنیچر نہیں ہے۔" : "There’s no furniture in this room."}</p>
              )}
              <ul className={styles.list}>
                {project.items.map((it) => {
                  const e = findEntry(it.catalogId);
                  if (!e) return null;
                  const fin = getFinish(it.finish);
                  const fabric = it.fabric ? getFinish(it.fabric) : null;
                  return (
                    <li key={it.id}>
                      <span className={styles.swatch} style={{ background: fabric?.color ?? fin.color }} aria-hidden />
                      <span>
                        <strong>{rtl ? e.nameUr : e.name}</strong>
                        <br />
                        <span className={styles.muted}>
                          {Math.round(e.width * 100)}×{Math.round(e.depth * 100)}×{Math.round(e.height * 100)} cm ·{" "}
                          {rtl ? fin.nameUr : fin.name}
                          {fabric && " · " + (rtl ? fabric.nameUr : fabric.name)}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className={styles.muted}>{t("checkWithTape", lang)}</p>
            </section>
          )}
        </aside>
      </main>
    </div>
  );
}
