"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";

const icons = {
  home: "M3 10 12 3l9 7v11H3z M8 21v-9h8v9",
  link: "M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7.1-7l-1.7 1.8M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 0 0 7.1 7l1.7-1.8",
  cube: "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10",
  help: "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 1 1 5 2.3Q12 12.6 12 14m0 3v.1",
  photo: "M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M14 8h.5",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  close: "M6 6l12 12M6 18 18 6",
  upload: "M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5",
  scan: "M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M2 12h20M8 9l4-2 4 2M8 15l4 2 4-2",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  top: "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M8 8h8v8H8z",
  pdf: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4",
  print: "M6 8V3h12v5M6 18H3V8h18v10h-3M6 14h12v8H6zM17 11h.2",
  comment: "M4 4h16q1 0 1 2v10q0 1-1 1H9l-6 4V6q0-2 1-2ZM8 9h8m-8 4h5",
  sofa: "M5 10V7q0-3 3-3h8q3 0 3 3v3M7 15h10v-3a2.5 2.5 0 0 1 5 0v5q0 2-2 2H4q-2 0-2-2v-5a2.5 2.5 0 0 1 5 0v3M5 19v2m14-2v2",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM9 10a3 3 0 1 1 6 0 3 3 0 1 1-6 0",
  back: "M20 12H4m7-7-7 7 7 7",
  menu: "M3 6h18M3 12h18M3 18h18",
};
export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

export function Header({ page, children }: { page?: "home" | "photo"; children?: ReactNode }) {
  const info = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <header className="siteHeader">
      <div className="wrap headerInner">
        <Link className="brand" href="/" aria-label="Home Décor Assistant home">
          <span>
            <Icon name="home" size={25} />
          </span>{" "}
          Home Décor Assistant
        </Link>
        {page ? (
          <>
            <button
              className="btn menu"
              aria-label="Navigation menu"
              aria-expanded={open}
              aria-controls="navigation"
              onClick={() => setOpen(!open)}
            >
              <Icon name={open ? "close" : "menu"} />
            </button>
            <nav id="navigation" className={open ? "nav expanded" : "nav"} aria-label="Main">
              <Link href="/" aria-current={page === "home" ? "page" : undefined} onClick={() => setOpen(false)}>
                Home
              </Link>
              <Link href="/photo" aria-current={page === "photo" ? "page" : undefined} onClick={() => setOpen(false)}>
                Photo tools
              </Link>
              <button
                className="how"
                onClick={() => {
                  setOpen(false);
                  info.current?.showModal();
                }}
              >
                <Icon name="help" size={18} />
                How it works
              </button>
            </nav>
            <dialog className="popup" ref={info} aria-labelledby="helpTitle">
              <div className="popupTop">
                <h2 id="helpTitle">How it works</h2>
                <button className="btn square" aria-label="Close" onClick={() => info.current?.close()}>
                  <Icon name="close" />
                </button>
              </div>
              <div className="guide">
                <Icon name="cube" />
                <div>
                  <h3>Open a room</h3>
                  <p>
                    Use the link your designer shared or try the demo on the home page. Drag to look around and pinch or
                    scroll to zoom.
                  </p>
                </div>
                <Icon name="pin" />
                <div>
                  <h3>Leave a comment</h3>
                  <p>
                    Choose a spot in the room or select a piece of furniture. Cloud links send comments to your
                    designer. Demo comments stay in this browser.
                  </p>
                </div>
                <Icon name="pdf" />
                <div>
                  <h3>Take measurements with you</h3>
                  <p>
                    Open the carpenter sheet to print the floor plan and furniture dimensions or save them as a PDF.
                  </p>
                </div>
                <Icon name="photo" />
                <div>
                  <h3>Work from a photo</h3>
                  <p>
                    Photo tools can identify surfaces in a room or generate a 3D model of a single piece of furniture.
                  </p>
                </div>
              </div>
            </dialog>
          </>
        ) : (
          children
        )}
      </div>
    </header>
  );
}

export function OpenLink() {
  const modal = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(false);
  return (
    <>
      <button
        className="btn outline"
        onClick={() => {
          setError(false);
          modal.current?.showModal();
        }}
      >
        <Icon name="link" />
        Open shared link
      </button>
      <dialog ref={modal} className="popup" aria-labelledby="linkTitle">
        <div className="popupTop">
          <h2 id="linkTitle">Open a shared room</h2>
          <button className="btn square" aria-label="Close" onClick={() => modal.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(new FormData(e.currentTarget).get("design")).trim();
            try {
              const url = new URL(value, window.location.href);
              // Only navigate to known local viewer routes. Never follow a pasted external URL.
              if (
                url.origin === location.origin &&
                (/^\/s\/[\w-]+$/.test(url.pathname) || (url.pathname === "/view" && url.hash.length > 1))
              ) {
                window.location.assign(url.pathname + url.hash);
                return;
              }
            } catch {}
            setError(true);
          }}
        >
          <label className="field">
            Paste the link from your designer
            <input
              type="text"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              name="design"
              placeholder="https://…"
              required
              onChange={() => setError(false)}
              aria-invalid={error}
            />
          </label>
          {error && <p role="alert">Use a room link from this site containing /s/ or /view#.</p>}
          <button className="btn primary" type="submit">
            Open room <Icon name="arrow" />
          </button>
        </form>
      </dialog>
    </>
  );
}

export function Notice({ error }: { error?: string | null }) {
  return (
    <>
      <Header />
      <main className="wrap notice" role={error ? "alert" : "status"}>
        <Icon name="cube" size={36} />
        <h1>{error ? "Can’t open this design" : "Loading design…"}</h1>
        {error && (
          <>
            <p>{error}</p>
            <Link href="/" className="btn primary">
              <Icon name="back" />
              Return home
            </Link>
          </>
        )}
      </main>
    </>
  );
}
