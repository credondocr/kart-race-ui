import { parse } from 'node-html-parser';

const clean = (el) => el?.text.replace(/&nbsp;|\u00a0/g, ' ').trim() ?? '';

// "00:22:067" -> "22.067", "22,89" -> "22.890"
export function time(raw) {
  if (!raw) return '';
  const clock = raw.match(/^(\d+):(\d+):(\d+)$/);
  if (clock) {
    const [, m, s, ms] = clock;
    return Number(m) ? `${Number(m)}:${s}.${ms}` : `${s}.${ms}`;
  }
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) ? n.toFixed(3) : raw;
}

export function parseHeat(html) {
  const doc = parse(html);
  const rows = (id) => doc.querySelectorAll(`#${id} tr`).map((tr) => tr.querySelectorAll('td'));

  const [head, ...body] = rows('dg');
  if (!head || head.length < 2) throw new Error('ClubSpeed: lap table #dg not found');
  const history = rows('dgTopPersonalTimes');

  const drivers = head.slice(1).map((td, i) => {
    const [, kart, name] = clean(td.querySelector('.racername')).match(/^(\d+):\s*(.*)$/) ?? [, '', clean(td)];
    const laps = [];
    let avg = '';
    for (const cells of body) {
      const value = time(clean(cells[i + 1]));
      if (clean(cells[0]) === 'Avg') avg = value;
      else if (value) laps.push(value);
    }
    return { name, kart, avg, laps, history: history.map((r) => time(clean(r[i]))).filter(Boolean) };
  });

  return {
    date: clean(doc.querySelector('#lblHeatDate')),
    name: clean(doc.querySelector('#lblHeatName')),
    drivers,
    records: rows('dgRecords').slice(1).map(([label, who, t, date]) => ({
      label: clean(label), who: clean(who), time: time(clean(t)), date: clean(date),
    })),
    today: rows('dgBestLTimes').slice(1).map((r) => r.map(clean).filter(Boolean)).filter((r) => r.length),
  };
}
