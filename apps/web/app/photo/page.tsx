'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { segment } from './segment';
import styles from './photo.module.css';

export default function Photo() {
  const source = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const access = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [labels, setLabels] = useState<Awaited<ReturnType<typeof segment>>>([]);
  const [glb, setGlb] = useState('');
  const [job, setJob] = useState('');
  const stop = useRef(false);
  useEffect(() => {
    stop.current = false;
    return () => { stop.current = true; };
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try { await action(); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Unable to process this photo.'); }
    finally { setBusy(false); }
  }

  async function choose(file: File) {
    setReady(false);
    setLabels([]);
    setGlb('');
    setJob('');
    if (file.size > 15000000) throw Error('Choose a photo under 15 MB.');
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bitmap.width,bitmap.height));
    const photo = source.current!;
    photo.width = Math.max(1, Math.round(bitmap.width * scale));
    photo.height = Math.max(1, Math.round(bitmap.height * scale));
    photo.getContext('2d')!.drawImage(bitmap,0,0,photo.width,photo.height);
    bitmap.close();
    setReady(true);
    setStatus('Photo ready. Choose a tool below.');
  }

  async function analyse() {
    setStatus('Running SegFormer on this device. The first run downloads the model.');
    const results = await segment(source.current!,overlay.current!);
    setLabels(results);
    setStatus(results.length ? 'Estimated share of image pixels by surface or object.' : 'No supported surfaces found.');
  }

  async function generate() {
    const code = access.current!.value.trim();
    if (!code) throw Error('Enter the access code from your site administrator.');
    async function request(body: { image: string } | { id: string }) {
      const response = await fetch('/api/model', {
        method:'POST', headers: { 'Content-Type':'application/json', Authorization:'Bearer ' + code },
        body:JSON.stringify(body)
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      return result;
    }
    let id = job;
    if (!id) {
      if (!confirm('Send this photo to Meshy through this site and spend generation credits?')) return;
      setStatus('Submitting furniture photo…');
      id = (await request({image:source.current!.toDataURL('image/jpeg',.88)})).id;
      setJob(id);
    }
    for (let i=0; i<120 && !stop.current; i++) {
      const result = await request({id});
      if (result.glb) {
        setGlb(result.glb);
        setStatus('Textured model ready. Save the GLB before the provider link expires.');
        return;
      }
      setStatus('Generating 3D model · ' + result.progress + '%');
      await new Promise(resolve => setTimeout(resolve,5000));
    }
    setStatus('Generation is still pending. Check again without submitting a new job.');
  }

  return <main className={styles.page}>
    <Link href="/">← Home Décor Assistant</Link>
    <h1>Photo tools</h1>
    <label>Room or furniture photo
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => {
        const file = e.target.files?.[0];
        if (file) void run(() => choose(file));
      }} />
    </label>
    <canvas ref={source} hidden={!ready || labels.length > 0} aria-label="Selected photograph" />
    <canvas ref={overlay} hidden={!labels.length} aria-label="Segmentation overlay. See percentages below." />
    <p role="status">{status}</p>
    {labels.length > 0 && <ul>{labels.map(l => <li key={l.name}>
      <span style={{background:l.color}} />{l.name} · {l.percent}%
    </li>)}</ul>}
    <section>
      <h2>Identify room surfaces</h2>
      <p>Highlight walls, floors, openings and furniture locally. Pixel coverage does not measure physical area.</p>
      <button disabled={!ready || busy} onClick={() => run(analyse)}>Segment photo</button>
    </section>
    <section>
      <h2>Generate a 3D object</h2>
      <p>Use a clear photo of one piece of furniture. Meshy infers unseen sides and scale.
        This sends the original view without the overlay to Meshy and uses paid credits.</p>
      <label>Generation access code<input type="password" autoComplete="off" ref={access} /></label>
      {!glb && <button disabled={!ready || busy} onClick={() => run(generate)}>{job ? 'Check existing job' : 'Generate textured GLB'}</button>}
      {job && <small>Task {job}</small>}
      {glb && <a href={glb} rel="noreferrer">Download 3D model (.glb)</a>}
    </section>
  </main>;
}
