"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Header, Icon } from "../Interface";
import { ToolArt } from "../Artwork";
import { useEffect, useRef, useState } from "react";
import { segment } from "./segment";
import styles from "./photo.module.css";

export default function Photo() {
  return (
    <>
      <Header page="photo" />
      <Suspense
        fallback={
          <main className="wrap notice" role="status">
            Loading photo tools…
          </main>
        }
      >
        <Studio />
      </Suspense>
    </>
  );
}

function Studio() {
  const model = useSearchParams().get("tool") === "model";
  const [filename, setFilename] = useState("");
  const [previewOriginal, setPreviewOriginal] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [failed, setFailed] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const switchTool = (next: boolean) => {
    if (next === model || busy) return;
    window.history.replaceState(null, "", next ? "/photo?tool=model" : "/photo?tool=surfaces");
    setStatus("");
    setFailed(false);
  };

  const source = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const access = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [labels, setLabels] = useState<Awaited<ReturnType<typeof segment>>>([]);
  const [glb, setGlb] = useState("");
  const [job, setJob] = useState("");
  const stop = useRef(false);
  useEffect(() => {
    stop.current = false;
    return () => {
      stop.current = true;
    };
  }, []);

  async function run(action: () => Promise<void>) {
    setFailed(false);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setFailed(true);
      setStatus(e instanceof Error ? e.message : "Unable to process this photo.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw Error("Choose a JPG, PNG or WebP image.");
    if (file.size > 15000000) throw Error("Choose a photo up to 15 MB.");
    setStatus("Opening photo…");
    setReady(false);
    setLabels([]);
    setGlb("");
    setJob("");

    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const photo = source.current!;
    photo.width = Math.max(1, Math.round(bitmap.width * scale));
    photo.height = Math.max(1, Math.round(bitmap.height * scale));
    photo.getContext("2d")!.drawImage(bitmap, 0, 0, photo.width, photo.height);
    bitmap.close();
    setFilename(file.name);
    setPreviewOriginal(false);
    setReady(true);
    setStatus("Photo ready.");
  }

  async function analyse() {
    setStatus("Running SegFormer on this device. The first run downloads the model.");
    const results = await segment(source.current!, overlay.current!);
    setLabels(results);
    setPreviewOriginal(false);
    setStatus(
      results.length ? "Estimated share of image pixels by surface or object." : "No supported surfaces found.",
    );
  }

  async function generate() {
    const code = access.current!.value.trim();
    if (!code) throw Error("Enter the access code from your site administrator.");
    async function request(body: { image: string } | { id: string }) {
      const response = await fetch("/api/model", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + code },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      return result;
    }
    let id = job;
    if (!id) {
      if (!confirm("Send this photo to Meshy through this site and spend generation credits?")) return;
      setStatus("Submitting furniture photo…");
      id = (await request({ image: source.current!.toDataURL("image/jpeg", 0.88) })).id;
      setJob(id);
    }
    for (let i = 0; i < 120 && !stop.current; i++) {
      const result = await request({ id });
      if (result.glb) {
        setGlb(result.glb);
        setStatus("Textured model ready. Save the GLB before the provider link expires.");
        return;
      }
      setStatus("Generating 3D model · " + result.progress + "%");
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
    setStatus("Generation is still pending. Check again without submitting a new job.");
  }

  const showOverlay = !model && labels.length > 0 && !previewOriginal;
  return (
    <main className={"wrap " + styles.page}>
      <h1>Photo tools</h1>
      <div className={styles.grid}>
        <section className={styles.workspace} aria-label="Photo workspace">
          <input
            ref={picker}
            type="file"
            hidden
            aria-label="Room or furniture photo"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void run(() => choose(file));
            }}
          />
          <div
            className={styles.preview}
            data-active={dragging}
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files[0];
              if (!busy && file) void run(() => choose(file));
            }}
          >
            {!ready && (
              <button className={styles.drop} disabled={busy} onClick={() => picker.current?.click()}>
                <ToolArt model={model} />
                <strong>{model ? "Choose a furniture photo" : "Choose a room photo"}</strong>
                <span>JPG, PNG or WebP · Up to 15 MB</span>
                <span className="btn primary">
                  <Icon name="upload" />
                  Choose photo
                </span>
              </button>
            )}
            <canvas ref={source} hidden={!ready || showOverlay} aria-label="Selected photograph" />
            <canvas ref={overlay} hidden={!showOverlay} aria-label="Identified surfaces and objects" />
          </div>
          {ready && (
            <div className={styles.file}>
              <b dir="auto">{filename}</b>
              <button className="btn" disabled={busy} onClick={() => picker.current?.click()}>
                <Icon name="upload" size={17} />
                Replace
              </button>
            </div>
          )}
          {!model && !!labels.length && (
            <div className={styles.results}>
              <div className={styles.file}>
                <h3>Image coverage</h3>
                <button className="btn" onClick={() => setPreviewOriginal(!previewOriginal)}>
                  {showOverlay ? "Show original" : "Show overlay"}
                </button>
              </div>
              <ul>
                {labels.map((l) => (
                  <li key={l.name}>
                    <span style={{ background: l.color }} />
                    {l.name}
                    <b>{l.percent}%</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <section aria-label="Tools" className={styles.panel}>
          <div className={styles.toggle}>
            <button aria-pressed={!model} disabled={busy} onClick={() => switchTool(false)}>
              <Icon name="scan" />
              Surfaces
            </button>
            <button aria-pressed={model} disabled={busy} onClick={() => switchTool(true)}>
              <Icon name="cube" />
              3D model
            </button>
          </div>
          <div className="stack" hidden={model}>
            <h2>Identify room surfaces</h2>
            <p>
              Highlight walls, floors, openings and furniture. Percentages show each surface’s share of the image. Use a
              tape measure for physical dimensions.
            </p>
            <p className={styles.tip}>
              Your photo stays on this device. The first scan downloads the recognition model.
            </p>
            <button className="btn primary" disabled={!ready || busy} onClick={() => run(analyse)}>
              <Icon name="scan" />
              Identify surfaces
            </button>
          </div>
          <div className="stack" hidden={!model}>
            <h2>Generate a 3D model</h2>
            <p>Choose a clear photo of one piece of furniture. Meshy estimates the scale and any hidden sides.</p>
            <label className="field">
              Generation access code
              <input type="password" autoComplete="off" ref={access} disabled={busy} placeholder="Enter your code" />
            </label>
            <p className={styles.tip}>
              Generating a model sends your photo to Meshy and uses paid credits. You’ll be asked to confirm first.
            </p>
            {!glb && (
              <button className="btn primary" disabled={!ready || busy} onClick={() => run(generate)}>
                <Icon name="cube" />
                {job ? "Check existing job" : "Generate 3D model"}
              </button>
            )}
            {job && <small>Task {job}</small>}
            {glb && (
              <a className="btn primary" href={glb} rel="noreferrer">
                Download model (.glb)
                <Icon name="arrow" />
              </a>
            )}
          </div>
          <p role={failed ? "alert" : "status"} className={styles.status}>
            {busy && <span />}
            {status}
          </p>
        </section>
      </div>
    </main>
  );
}
