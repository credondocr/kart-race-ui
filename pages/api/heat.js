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
  let previous, id;
  try {
    // Local preview of an older race: /?heat=258553 (ignored in production).
    const wanted = process.env.NODE_ENV !== 'production' && /^\d+$/.test(req.query.heat ?? '') && req.query.heat;
    previous = await (await get(wanted ? API.replace('previous.json?track=1&', `${wanted}.json?`) : API, 8000)).json();
    id = String(previous.race.id);
    if (!/^\d+$/.test(id)) throw new Error('ClubSpeed: bad heat id');
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'upstream' });
  }

  const source = PAGE + id;
  try {
    const heat = parseHeat(await (await get(source, 15000)).text());
    // Top RPM is drawn by a script on the ClubSpeed page, so it comes from the JSON instead.
    const rpm = (previous.scoreboard ?? [])
      .map((r) => ({ name: r.nickname, rpm: Number(r.rpm) }))
      .sort((a, b) => b.rpm - a.rpm)
      .slice(0, 3);
    return res.status(200).json({ id, source, ...heat, rpm });
  } catch (e) {
    console.error(e);
    return res.status(200).json({ source, error: 'parse' });
  }
}
