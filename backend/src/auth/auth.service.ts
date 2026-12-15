import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { decrypt, encrypt, fingerprint, isValidCedula, sha256, sixDigitCode } from '../common/security';
import { MailService } from './mail.service';
import {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  UpdateProfileDto,
  VerifyDto,
} from './auth.dto';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const CODE_MINUTES = 15;
const MAX_CODE_ATTEMPTS = 5;

/** Lo que el propio usuario puede ver de su cuenta (nunca hashes ni datos cifrados) */
export function publicUser(u: User) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    points: u.points,
    cedula: decrypt(u.cedulaEnc),
    phone: decrypt(u.phoneEnc),
    altEmail: u.altEmail,
    career: u.career,
    level: u.level,
    photo: u.photo,
    createdAt: u.createdAt,
  };
}

const norm = (email: string) => email.toLowerCase().trim();

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private mail: MailService,
  ) {}

  async register(dto: RegisterDto) {
    const email = norm(dto.email);
    const domain = process.env.ALLOWED_EMAIL_DOMAIN ?? 'espe.edu.ec';
    if (domain && !email.endsWith('@' + domain)) {
      throw new BadRequestException(`Solo se aceptan correos institucionales @${domain}`);
    }
    if (!isValidCedula(dto.cedula)) throw new BadRequestException('La cédula no es válida');

    const cedulaHash = fingerprint(dto.cedula);
    const [byEmail, byCedula] = await Promise.all([
      this.prisma.user.findUnique({ where: { email } }),
      this.prisma.user.findUnique({ where: { cedulaHash } }),
    ]);
    if (byEmail?.emailVerified) throw new ConflictException('Ese correo ya tiene una cuenta');
    if (byCedula?.emailVerified) throw new ConflictException('Esa cédula ya tiene una cuenta');
    // Registros sin verificar no bloquean a nadie: se reemplazan (evita que alguien "aparte" un correo ajeno)
    if (byCedula && byCedula.id !== byEmail?.id) await this.prisma.user.delete({ where: { id: byCedula.id } });

    const code = sixDigitCode();
    const data = {
      email,
      name: dto.name.trim().replace(/\s+/g, ' '),
      passwordHash: await bcrypt.hash(dto.password, 12),
      cedulaEnc: encrypt(dto.cedula),
      cedulaHash,
      phoneEnc: encrypt(dto.phone),
      altEmail: dto.altEmail ? norm(dto.altEmail) : null,
      career: dto.career,
      level: dto.level,
      consentAt: new Date(),
      verifyCodeHash: sha256(code),
      verifyCodeExp: new Date(Date.now() + CODE_MINUTES * 60_000),
      verifyAttempts: 0,
    };
    const user = byEmail
      ? await this.prisma.user.update({ where: { id: byEmail.id }, data })
      : await this.prisma.user.create({ data });
    await this.mail.sendCode(user.email, user.name, code);
    return { email: user.email, message: `Te enviamos un código de 6 dígitos a ${user.email}` };
  }

  async verify(dto: VerifyDto) {
    const user = await this.prisma.user.findUnique({ where: { email: norm(dto.email) } });
    if (!user || user.emailVerified || !user.verifyCodeHash || !user.verifyCodeExp) {
      throw new BadRequestException('No hay un código pendiente para ese correo');
    }
    if (user.verifyAttempts >= MAX_CODE_ATTEMPTS || user.verifyCodeExp < new Date()) {
      throw new BadRequestException('El código venció. Pide uno nuevo');
    }
    if (sha256(dto.code) !== user.verifyCodeHash) {
      await this.prisma.user.update({ where: { id: user.id }, data: { verifyAttempts: { increment: 1 } } });
      throw new BadRequestException('Código incorrecto');
    }
    const ok = await this.prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, verifyCodeHash: null, verifyCodeExp: null, verifyAttempts: 0 },
    });
    await this.prisma.notification.create({
      data: {
        userId: ok.id,
        title: '¡Bienvenido a EcoPrint ESPE! ♻️',
        body: 'Lleva tus botellas plásticas a un punto verde, escanea el QR y canjea tus puntos por figuras 3D.',
      },
    });
    return this.session(ok);
  }

  async resend(emailRaw: string) {
    const user = await this.prisma.user.findUnique({ where: { email: norm(emailRaw) } });
    // Respuesta igual exista o no, para no revelar qué correos están registrados
    const generic = { message: 'Si hay una cuenta pendiente, te enviamos un nuevo código' };
    if (!user || user.emailVerified) return generic;
    if (user.verifyCodeExp && user.verifyCodeExp.getTime() - Date.now() > (CODE_MINUTES - 1) * 60_000) {
      throw new HttpException('Espera un minuto antes de pedir otro código', HttpStatus.TOO_MANY_REQUESTS);
    }
    const code = sixDigitCode();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        verifyCodeHash: sha256(code),
        verifyCodeExp: new Date(Date.now() + CODE_MINUTES * 60_000),
        verifyAttempts: 0,
      },
    });
    await this.mail.sendCode(user.email, user.name, code);
    return generic;
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: norm(dto.email) } });
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      const min = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000);
      throw new HttpException(
        `Cuenta bloqueada por intentos fallidos. Intenta en ${min} min`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      if (user) {
        const failed = user.failedLogins + 1;
        await this.prisma.user.update({
          where: { id: user.id },
          data:
            failed >= MAX_FAILED_LOGINS
              ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
              : { failedLogins: failed },
        });
      }
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    if (!user.emailVerified) {
      throw new ForbiddenException({
        message: 'Primero verifica tu correo con el código que te enviamos',
        needsVerification: true,
      });
    }
    if (user.failedLogins || user.lockedUntil) {
      await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    }
    return this.session(user);
  }

  async me(userId: string) {
    return publicUser(await this.prisma.user.findUniqueOrThrow({ where: { id: userId } }));
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.phone !== undefined ? { phoneEnc: encrypt(dto.phone) } : {}),
        ...(dto.altEmail !== undefined ? { altEmail: norm(dto.altEmail) } : {}),
        ...(dto.career !== undefined ? { career: dto.career } : {}),
        ...(dto.level !== undefined ? { level: dto.level } : {}),
        ...(dto.photo !== undefined ? { photo: dto.photo } : {}),
      },
    });
    return publicUser(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(dto.current, user.passwordHash))) {
      throw new BadRequestException('La contraseña actual no coincide');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.password, 12) },
    });
    return { ok: true };
  }

  /**
   * Derecho de eliminación (LOPDP): borra los datos personales y deja la cuenta anónima
   * para no descuadrar las estadísticas de reciclaje.
   */
  async deleteAccount(userId: string, password: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new BadRequestException('Contraseña incorrecta');
    }
    if (user.role === 'ADMIN') throw new BadRequestException('El administrador no puede eliminarse');
    await this.prisma.$transaction([
      this.prisma.notification.deleteMany({ where: { userId } }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          email: `eliminado-${user.id}@anonimo.local`,
          name: 'Cuenta eliminada',
          passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 4),
          cedulaEnc: null,
          cedulaHash: null,
          phoneEnc: null,
          altEmail: null,
          photo: null,
          emailVerified: false,
          points: 0,
        },
      }),
    ]);
    return { ok: true };
  }

  private session(user: User) {
    const token = this.jwt.sign({ sub: user.id, email: user.email, role: user.role });
    return { token, user: publicUser(user) };
  }
}
