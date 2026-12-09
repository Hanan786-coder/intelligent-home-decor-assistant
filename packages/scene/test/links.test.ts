import { describe, expect, it } from 'vitest';
import { arModelUrl, isPublicHttps, sceneViewerIntent, sceneViewerUrl, shareLink } from '../src';

describe('links', () => {
  it('builds share links with a token or with the design inside', () => {
    expect(shareLink('https://x.app/', { token: 'abc' })).toBe('https://x.app/s/abc');
    expect(shareLink('https://x.app', { encoded: 'eyJ' })).toBe('https://x.app/view#eyJ');
    expect(arModelUrl('https://x.app', { token: 'a b' })).toBe('https://x.app/api/ar?t=a%20b');
  });

  it('opens Scene Viewer in AR at true scale', () => {
    const model = arModelUrl('https://x.app', { token: 'abc' });
    const url = sceneViewerUrl(model, 'Drawing room & co');
    expect(url).toBe(
      'https://arvr.google.com/scene-viewer/1.0?file=https%3A%2F%2Fx.app%2Fapi%2Far%3Ft%3Dabc&mode=ar_only&resizable=false&title=Drawing%20room%20%26%20co',
    );
    const intent = sceneViewerIntent(model, 'Room', 'https://x.app/s/abc');
    expect(intent.startsWith('intent://arvr.google.com/scene-viewer/1.0?file=')).toBe(true);
    expect(intent).toContain('#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;');
    expect(intent.endsWith(';end;')).toBe(true);
  });

  it('knows Scene Viewer needs a public https site', () => {
    expect(isPublicHttps('https://x.app')).toBe(true);
    expect(isPublicHttps('http://x.app')).toBe(false);
    expect(isPublicHttps('https://localhost:3000')).toBe(false);
  });
});
