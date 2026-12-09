import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decrypt, ecuadorDay, encrypt, fingerprint, isValidCedula, mask } from '../src/common/security';

test('cédula ecuatoriana', () => {
  assert.equal(isValidCedula('1710034065'), true);
  assert.equal(isValidCedula('1710034066'), false); // verificador incorrecto
  assert.equal(isValidCedula('2510034065'), false); // provincia 25 no existe
  assert.equal(isValidCedula('17100340'), false);
  assert.equal(isValidCedula('17a0034065'), false);
});

test('cifrado ida y vuelta, distinto cada vez', () => {
  const a = encrypt('0991234567');
  assert.notEqual(a, encrypt('0991234567'));
  assert.equal(decrypt(a), '0991234567');
  assert.equal(fingerprint('x'), fingerprint('x'));
  assert.throws(() => decrypt(a.slice(0, -2) + 'AA')); // datos alterados
});

test('máscara', () => assert.equal(mask('1710034065'), '17******65'));

test('día de Ecuador (UTC-5)', () => {
  // 03:00 UTC del 9-dic = 22:00 del 8-dic en Ecuador
  const { start, tomorrow } = ecuadorDay(new Date('2026-12-09T03:00:00Z'));
  assert.equal(start.toISOString(), '2026-12-08T05:00:00.000Z');
  assert.equal(tomorrow.toISOString(), '2026-12-09T05:00:00.000Z');
});
