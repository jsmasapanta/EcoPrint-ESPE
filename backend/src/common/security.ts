import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt } from 'crypto';

/**
 * Clave para cifrar datos personales (cédula, celular). 64 caracteres hex = 32 bytes.
 * En producción es obligatoria; en desarrollo se usa una fija para no romper el arranque.
 */
function dataKey(): Buffer {
  const hex = process.env.DATA_KEY;
  if (hex && /^[0-9a-f]{64}$/i.test(hex)) return Buffer.from(hex, 'hex');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DATA_KEY debe tener 64 caracteres hex (openssl rand -hex 32)');
  }
  return createHash('sha256').update('ecoprint-solo-desarrollo').digest();
}

/** AES-256-GCM: iv.tag.datos en base64url */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', dataKey(), iv);
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(enc: string | null | undefined): string | null {
  if (!enc) return null;
  const [iv, tag, data] = enc.split('.').map((p) => Buffer.from(p, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', dataKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}

/** Huella determinista para buscar/garantizar unicidad sin guardar el dato en claro */
export const fingerprint = (value: string) =>
  createHmac('sha256', dataKey()).update(value).digest('hex');

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export const sixDigitCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

/** Muestra solo los últimos dígitos: 17******65 */
export const mask = (v: string | null) => (v ? v.slice(0, 2) + '*'.repeat(Math.max(0, v.length - 4)) + v.slice(-2) : null);

/** Cédula ecuatoriana: provincia 01-24 o 30, tercer dígito < 6 y dígito verificador módulo 10 */
export function isValidCedula(ced: string): boolean {
  if (!/^\d{10}$/.test(ced)) return false;
  const prov = Number(ced.slice(0, 2));
  if (!((prov >= 1 && prov <= 24) || prov === 30)) return false;
  if (Number(ced[2]) >= 6) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let n = Number(ced[i]) * (i % 2 === 0 ? 2 : 1);
    if (n > 9) n -= 9;
    sum += n;
  }
  return (10 - (sum % 10)) % 10 === Number(ced[9]);
}

/** Ecuador continental es UTC-5 todo el año (sin horario de verano) */
export const ECUADOR_OFFSET_MS = -5 * 3600_000;

/** Inicio del día de hoy y de mañana en hora de Ecuador, como instantes UTC */
export function ecuadorDay(now = new Date()) {
  const local = new Date(now.getTime() + ECUADOR_OFFSET_MS);
  local.setUTCHours(0, 0, 0, 0);
  const start = new Date(local.getTime() - ECUADOR_OFFSET_MS);
  return { start, tomorrow: new Date(start.getTime() + 86_400_000) };
}
