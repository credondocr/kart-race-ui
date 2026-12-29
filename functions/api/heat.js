// Cloudflare Pages Function: only relays the ClubSpeed results page, which the
// browser cannot read itself (no CORS). Parsing happens on the TV.
const PAGE = 'https://frcostarica.clubspeedtiming.com/privatewww/allracersresults-frcostarica.aspx?HeatNo=';

export async function onRequestGet({ request }) {
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!/^\d+$/.test(id)) return new Response('bad id', { status: 400 });
  const upstream = await fetch(PAGE + id, { signal: AbortSignal.timeout(15000) });
  if (!upstream.ok) return new Response('upstream', { status: 502 });
  // text/plain: third-party HTML must never render on our own origin.
  return new Response(upstream.body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=300',
    },
  });
}
