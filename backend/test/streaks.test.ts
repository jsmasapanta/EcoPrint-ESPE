import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streaks } from '../src/recycling/recycling.service';

// Fechas a mediodía de Ecuador (17:00 UTC) para no depender de la zona horaria
const d = (day: string) => new Date(`${day}T17:00:00Z`);
const now = d('2026-12-14');

test('racha actual cuenta días seguidos hasta hoy', () => {
  assert.deepEqual(streaks([d('2026-12-12'), d('2026-12-13'), d('2026-12-14'), d('2026-12-14')], now), {
    current: 3, best: 3, recycledToday: true,
  });
});

test('la racha sigue viva si reciclé ayer, pero se corta si fue antes', () => {
  assert.equal(streaks([d('2026-12-12'), d('2026-12-13')], now).current, 2);
  assert.equal(streaks([d('2026-12-10'), d('2026-12-11')], now).current, 0);
});

test('la mejor racha se guarda aunque la actual sea menor', () => {
  const r = streaks([d('2026-12-01'), d('2026-12-02'), d('2026-12-03'), d('2026-12-04'), d('2026-12-14')], now);
  assert.equal(r.best, 4);
  assert.equal(r.current, 1);
});

test('sin reciclajes no hay racha', () => {
  assert.deepEqual(streaks([], now), { current: 0, best: 0, recycledToday: false });
});
