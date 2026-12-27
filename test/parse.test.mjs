import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHeat, time } from '../lib/parse.mjs';

test('parses a real ClubSpeed heat page', () => {
  const heat = parseHeat(readFileSync(new URL('heat.html', import.meta.url), 'utf8'));
  assert.equal(heat.name, '7 min Heat');
  assert.deepEqual(heat.drivers.map((d) => [d.kart, d.name, d.laps.length, d.avg]), [
    ['17', 'Rafa05', 17, '23.425'], ['8', 'boade', 16, '23.768'], ['9', 'Adrian', 14, '28.831'],
  ]);
  assert.deepEqual(heat.drivers[0].history, ['22.067', '22.145', '22.355']);
  assert.equal(heat.records.length, 4);
  assert.equal(heat.records[3].time, '20.006');
});

test('formats times and rejects an unknown page', () => {
  assert.equal(time('22,89'), '22.890');
  assert.equal(time('01:02:500'), '1:02.500');
  assert.throws(() => parseHeat('<html></html>'));
});
