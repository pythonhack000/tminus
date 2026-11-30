import React from 'https://esm.sh/react@18.2.0';
import { ImageResponse } from 'https://deno.land/x/og_edge@0.0.6/mod.ts';
import { serviceClient } from '../_shared/http.ts';
import { cardText } from '../_shared/og.ts';

// Link preview image of the public track record (1200x630). Public: it shows only what the record page shows.
const FONT = 'https://cdn.jsdelivr.net/npm/@fontsource/schibsted-grotesk@5.3.0/files/schibsted-grotesk-latin-600-normal.woff';
const CACHE_SECONDS = 3600;
const COLORS = { void: '#000000', ink: '#ecebe6', dim: '#85888d', signal: '#ff5a1f' };

let fontData: Promise<ArrayBuffer> | null = null;
const font = () => (fontData ??= fetch(FONT).then((r) => {
  if (!r.ok) throw new Error(`font ${r.status}`);
  return r.arrayBuffer();
}));

Deno.serve(async () => {
  try {
    const db = serviceClient();
    const [record, owner] = await Promise.all([db.rpc('public_record'), db.rpc('public_owner')]);
    if (record.error) throw record.error;
    const name = typeof owner.data?.name === 'string' ? owner.data.name : null;
    const text = cardText(record.data ?? [], name);

    return new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '80px', background: COLORS.void, color: COLORS.ink, fontFamily: 'Schibsted' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 88, lineHeight: 1.05, letterSpacing: '-0.02em' }}>{text.headline}</div>
            {text.detail && <div style={{ fontSize: 64, lineHeight: 1.1, marginTop: 24, color: COLORS.signal }}>{text.detail}</div>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', fontSize: 34, color: COLORS.dim }}>
            <div style={{ width: 18, height: 18, background: COLORS.signal, marginRight: 20 }} />
            {text.footer}
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts: [{ name: 'Schibsted', data: await font(), weight: 600, style: 'normal' }],
        headers: { 'cache-control': `public, max-age=${CACHE_SECONDS}` },
      },
    );
  } catch (e) {
    console.error('og: render failed', e instanceof Error ? e.message : e);
    return new Response('preview unavailable', { status: 500 });
  }
});
