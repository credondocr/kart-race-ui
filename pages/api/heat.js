import { parseHeat } from '../../lib/parse.mjs';

// The same public endpoints and key the current page already uses from the browser.
const API = 'https://fklindora.clubspeedtiming.com/api/index.php/races/previous.json?track=1&key=cs-dev';
const PAGE = 'https://frcostarica.clubspeedtiming.com/privatewww/allracersresults-frcostarica.aspx?HeatNo=';

const get = async (url, ms) => {
  const upstream = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(ms) });
  if (!upstream.ok) throw new Error(`ClubSpeed ${upstream.status}`);
  return upstream;
};

export default async function handler(req, res) {
  let id = /^\d+$/.test(req.query.id ?? '') ? req.query.id : '';
  // Without ?id (TVs still running the previous page) look up the last heat here.
  if (!id) {
    try {
      id = String((await (await get(API, 8000)).json()).race.id);
      if (!/^\d+$/.test(id)) throw new Error('ClubSpeed: bad heat id');
    } catch (e) {
      console.error(e);
      return res.status(502).json({ error: 'upstream' });
    }
  }

  const source = PAGE + id;
  try {
    const heat = parseHeat(await (await get(source, 15000)).text());
    // A finished heat never changes: the CDN answers the other TVs without running this again.
    if (req.query.id) res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    return res.status(200).json({ id, source, ...heat });
  } catch (e) {
    console.error(e);
    return res.status(200).json({ source, error: 'parse' });
  }
}
