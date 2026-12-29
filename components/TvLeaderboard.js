import Head from 'next/head';
import { parseHeat } from '../lib/parse.mjs';
import { QRCodeSVG } from 'qrcode.react';
import { Roboto_Condensed } from 'next/font/google';
import { useEffect, useState } from 'react';

const font = Roboto_Condensed({ subsets: ['latin'], style: ['normal', 'italic'] });
// Asked straight from the TV (ClubSpeed allows it), so waiting for a heat costs nothing on Vercel.
const LAST_HEAT = 'https://fklindora.clubspeedtiming.com/api/index.php/races/previous.json?track=1&key=cs-dev';
const PAGE = 'https://frcostarica.clubspeedtiming.com/privatewww/allracersresults-frcostarica.aspx?HeatNo=';
// The logo the ClubSpeed page already serves.
const LOGO = 'https://frcostarica.clubspeedtiming.com/privatewww/image1.jpg';
const COLORS = ['#f5c542', '#c7ced8', '#cd7f4a'];
const seconds = (t) => t.split(':').reduce((total, part) => total * 60 + Number(part), 0);
const best = (laps) => laps.reduce((a, b) => (seconds(b) < seconds(a) ? b : a), laps[0]);

export default function TvLeaderboard() {
  return (
    <div className={`tv ${font.className}`}>
      <Head><title>FIK Lindora · Resultados</title></Head>
      <Results />
    </div>
  );
}

function Results() {
  const [heat, setHeat] = useState(null);

  useEffect(() => {
    let timer;
    let alive = true;
    let shown;
    // Local preview of an older race: /?heat=258553 (ignored in production).
    const preview = process.env.NODE_ENV !== 'production' && new URLSearchParams(location.search).get('heat');
    const json = async (url) => {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      return res.json();
    };
    const load = async () => {
      let wait = 10000;
      // On a network or upstream failure the last good results stay on screen.
      try {
        const id = preview || String((await json(LAST_HEAT)).race.id);
        if (id !== shown) {
          const res = await fetch(`/api/heat?id=${id}`, { signal: AbortSignal.timeout(30000) });
          if (!res.ok) throw new Error(`/api/heat: ${res.status}`);
          const html = await res.text();
          let next;
          try {
            next = { id, source: PAGE + id, ...parseHeat(html) };
          } catch (e) {
            console.error(e);
            next = { source: PAGE + id, error: 'parse' };
          }
          if (alive) setHeat(next);
          // A page we could not read is retried, but not every 10 seconds.
          if (next.error) wait = 60000;
          else shown = id;
        }
      } catch (e) {
        console.error(e);
      }
      if (alive) timer = setTimeout(load, wait);
    };
    // The layout is drawn at 1920x1080 and scaled to whatever the TV reports.
    const fit = () => document.documentElement.style.setProperty('--scale', Math.min(innerWidth / 1920, innerHeight / 1080));
    fit();
    addEventListener('resize', fit);
    load();
    return () => { alive = false; clearTimeout(timer); removeEventListener('resize', fit); };
  }, []);

  if (!heat) return <p className="loading">Cargando resultados…</p>;
  // If ClubSpeed changes its HTML, show their page as before instead of a blank TV.
  if (heat.error) return <iframe className="fallback" src={heat.source} title="Resultados" />;
  return <Board heat={heat} />;
}

function Board({ heat }) {
  const { drivers, records, today } = heat;
  const wide = drivers.length <= 4;
  const most = Math.max(0, ...drivers.map((d) => d.laps.length));
  const rows = wide ? Math.max(9, Math.ceil(most / 2)) : Math.max(18, most);
  const leader = Math.min(...drivers.filter((d) => d.laps.length).map((d) => seconds(best(d.laps))));

  return (
    <div className="stage">
      <header>
        <div className="brand"><img src={LOGO} alt="FIK Lindora" /></div>
        <div className="heat">RESULTADOS<span>{heat.name} · {heat.date}</span></div>
        <div className="cta">
          <div>Escanea y mira<br />esta carrera<b>FIK.CR</b></div>
          <QRCodeSVG value={`https://fik.cr/#/racesummary/${heat.id}`} size={130} marginSize={2} />
        </div>
      </header>

      <main className={wide ? '' : 'cols'} style={{ gridTemplateColumns: `repeat(${drivers.length}, minmax(0, ${wide ? '592px' : '1fr'}))`, justifyContent: 'center' }}>
        {drivers.map((d, i) => {
          const fastest = d.laps.length ? best(d.laps) : '';
          return (
            <section className="card" key={`${d.kart}-${d.name}`} style={{ borderColor: COLORS[i] ?? '#3a414d' }}>
              <div className="who">
                <div className="pos" style={{ color: COLORS[i] ?? '#6c7480' }}>{i + 1}</div>
                <div><div className="name">{d.name}</div><div className="kart">Kart {d.kart}</div></div>
              </div>
              <div className="best">{fastest || '—'}</div>
              <div className="sub">
                <span>{!fastest ? '' : seconds(fastest) === leader ? 'LÍDER' : `+${(seconds(fastest) - leader).toFixed(3)}`}</span>
                <span>Prom <b>{Number(d.avg) ? d.avg : '—'}</b></span>
                {wide && <span><b>{d.laps.length}</b> vueltas</span>}
              </div>
              <div className="laps" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
                {d.laps.map((t, j) => (
                  <div className={t === fastest ? 'top' : ''} key={j}><i>{j + 1}</i>{t}</div>
                ))}
              </div>
              {d.history.length > 0 && (
                <div className="hist">
                  <h2>HISTORIAL TOP 3</h2>
                  {d.history.map((t, j) => <div key={j}><i>{j + 1}</i>{t}</div>)}
                </div>
              )}
            </section>
          );
        })}
      </main>

      <footer>
        {today.length > 0 && (
          <div className="box day">
            <h2>MEJORES DE HOY</h2>
            {today.slice(0, 3).map((row, i) => <div className="today" key={i}>{row.join(' · ')}</div>)}
          </div>
        )}
        <div className="box grow">
          <h2>RÉCORDS</h2>
          <div className="recs">
            {records.map((r) => (
              <div key={r.label}>
                <span>{{ 'This week': 'Semana', 'This Month': 'Mes', 'This year': 'Año', 'All Time': 'Histórico' }[r.label] ?? r.label}</span>
                <b>{r.time}</b><span>{r.who}</span>
              </div>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
