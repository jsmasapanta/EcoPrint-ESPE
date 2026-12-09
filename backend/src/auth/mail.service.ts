import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

/**
 * Envía el código de verificación al correo institucional.
 * Con SMTP_HOST vacío (desarrollo) el código se imprime en la consola del servidor.
 * Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_USER=<cuenta>, SMTP_PASS=<contraseña de aplicación>.
 */
@Injectable()
export class MailService {
  private log = new Logger('Correo');
  private transport = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 465),
        secure: Number(process.env.SMTP_PORT ?? 465) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      })
    : null;

  async sendCode(to: string, name: string, code: string) {
    if (!this.transport) {
      this.log.warn(`[DESARROLLO] Código de verificación para ${to}: ${code}`);
      return;
    }
    await this.transport.sendMail({
      from: process.env.SMTP_FROM || `EcoPrint ESPE <${process.env.SMTP_USER}>`,
      to,
      subject: `${code} es tu código de EcoPrint ESPE`,
      text: `Hola ${name}:\n\nTu código para activar tu cuenta de EcoPrint ESPE es ${code}.\nVence en 15 minutos. Si no fuiste tú, ignora este correo.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:420px">
        <h2 style="color:#1f8a4c">♻️ EcoPrint ESPE</h2>
        <p>Hola ${name.replace(/[<>&]/g, '')}:</p>
        <p>Tu código para activar tu cuenta es:</p>
        <p style="font-size:32px;font-weight:800;letter-spacing:6px;color:#1f8a4c">${code}</p>
        <p style="color:#666">Vence en 15 minutos. Si no fuiste tú, ignora este correo.</p></div>`,
    });
  }
}
