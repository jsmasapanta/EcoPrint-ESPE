import { BadRequestException, Injectable } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { GreenPoint } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * QR dinámico firmado.
 * Formato del contenido del QR:  ECO1.<greenPointId>.<nonce>.<expUnix>.<firma>
 *  - nonce: valor aleatorio; en la BD es único, así cada QR sirve UNA sola vez.
 *  - exp:   vence a los pocos segundos, así una foto del QR no sirve después.
 *  - firma: HMAC-SHA256 con la clave secreta del punto verde; nadie puede fabricar QR falsos.
 */
export const QR_REFRESH_SECONDS = Number(process.env.QR_REFRESH_SECONDS ?? 30);
// Margen extra para que alcance a escanear justo cuando cambia el QR
const QR_VALID_SECONDS = QR_REFRESH_SECONDS + 15;

export interface QrPayload {
  greenPoint: GreenPoint;
  nonce: string;
  exp: number;
}

@Injectable()
export class QrService {
  constructor(private prisma: PrismaService) {}

  issue(gp: GreenPoint) {
    const nonce = randomBytes(12).toString('base64url');
    const exp = Math.floor(Date.now() / 1000) + QR_VALID_SECONDS;
    const body = `ECO1.${gp.id}.${nonce}.${exp}`;
    return { token: `${body}.${this.sign(gp.secret, body)}`, nonce, exp };
  }

  async verify(token: string): Promise<QrPayload> {
    const parts = token.trim().split('.');
    if (parts.length !== 5 || parts[0] !== 'ECO1') throw new BadRequestException('QR no válido');
    const [, gpId, nonce, expStr, sig] = parts;

    const gp = await this.prisma.greenPoint.findUnique({ where: { id: gpId } });
    if (!gp || !gp.active) throw new BadRequestException('Punto verde no válido');

    const expected = Buffer.from(this.sign(gp.secret, parts.slice(0, 4).join('.')));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      throw new BadRequestException('QR falsificado');
    }
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Date.now() / 1000) {
      throw new BadRequestException('El QR venció, escanea el código actual');
    }
    return { greenPoint: gp, nonce, exp };
  }

  private sign(secret: string, body: string) {
    return createHmac('sha256', secret).update(body).digest('base64url');
  }
}
