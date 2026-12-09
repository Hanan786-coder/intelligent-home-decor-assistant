/**
 * Links between the phone app, the web viewer and Google Scene Viewer.
 * `site` is where apps/web is deployed, e.g. "https://decor.example.com".
 */

export function shareLink(site: string, opts: { token?: string; encoded?: string }): string {
  const base = site.replace(/\/$/, '');
  return opts.token ? `${base}/s/${opts.token}` : `${base}/view#${opts.encoded ?? ''}`;
}

/** URL of the AR model (GLB) served by the web app. */
export function arModelUrl(site: string, opts: { token?: string; encoded?: string }): string {
  const base = site.replace(/\/$/, '');
  return opts.token ? `${base}/api/ar?t=${encodeURIComponent(opts.token)}` : `${base}/api/ar?d=${opts.encoded ?? ''}`;
}

/**
 * Scene Viewer page URL in AR mode at true scale (`resizable=false` stops
 * people pinching the furniture to the wrong size). The model URL must be
 * https; Scene Viewer can't load from localhost.
 */
export function sceneViewerUrl(modelUrl: string, title: string): string {
  const q = { file: modelUrl, mode: 'ar_only', resizable: 'false', title: title.slice(0, 60) };
  const query = Object.entries(q)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `https://arvr.google.com/scene-viewer/1.0?${query}`;
}

/** The same as an `intent://` link for a web page on Android, falling back to `fallback`. */
export function sceneViewerIntent(modelUrl: string, title: string, fallback: string): string {
  const url = sceneViewerUrl(modelUrl, title).replace(/^https:\/\//, '');
  return `intent://${url}#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(fallback)};end;`;
}

export const isPublicHttps = (site: string) => /^https:\/\//.test(site) && !/localhost|127\.0\.0\.1/.test(site);
