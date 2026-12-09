import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QrService } from './qr.service';
import { ecuadorDay } from '../common/security';

const POINTS_PER_SCAN = Number(process.env.POINTS_PER_SCAN ?? 10);
const COOLDOWN_SECONDS = Number(process.env.SCAN_COOLDOWN_SECONDS ?? 60);
export const MAX_SCANS_PER_DAY = Number(process.env.MAX_SCANS_PER_DAY ?? 8);

@Injectable()
export class RecyclingService {
  constructor(
    private prisma: PrismaService,
    private qr: QrService,
  ) {}

  async scan(userId: string, token: string) {
    const { greenPoint, nonce } = await this.qr.verify(token);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const now = new Date();
          const last = await tx.recyclingRecord.findFirst({
            where: { userId },
            orderBy: { createdAt: 'desc' },
          });
          if (last && now.getTime() - last.createdAt.getTime() < COOLDOWN_SECONDS * 1000) {
            const wait = Math.ceil(
              (COOLDOWN_SECONDS * 1000 - (now.getTime() - last.createdAt.getTime())) / 1000,
            );
            throw new HttpException(
              `Espera ${wait} s antes de registrar otra botella`,
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }

          // El día se cuenta en hora de Ecuador, aunque el servidor esté en UTC (AWS)
          const { start } = ecuadorDay(now);
          const today = await tx.recyclingRecord.count({
            where: { userId, createdAt: { gte: start } },
          });
          if (today >= MAX_SCANS_PER_DAY) {
            throw new HttpException(
              `Llegaste al límite de ${MAX_SCANS_PER_DAY} botellas por hoy. Tu escáner se activará mañana a las 00:00 para que sigas sumando puntos 🌱`,
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }

          // nonce es UNIQUE: si dos personas usan el mismo QR, solo la primera gana
          const record = await tx.recyclingRecord.create({
            data: { userId, greenPointId: greenPoint.id, nonce, points: POINTS_PER_SCAN },
          });
          const user = await tx.user.update({
            where: { id: userId },
            data: { points: { increment: POINTS_PER_SCAN } },
          });
          return {
            message: `¡Gracias por reciclar! +${POINTS_PER_SCAN} puntos`,
            pointsEarned: record.points,
            totalPoints: user.points,
            greenPoint: greenPoint.name,
            todayCount: today + 1,
            dailyLimit: MAX_SCANS_PER_DAY,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException('Este QR ya fue usado. Escanea el código nuevo');
      }
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034') {
        throw new HttpException('Intenta de nuevo', HttpStatus.CONFLICT);
      }
      throw e;
    }
  }

  /** Cuántas botellas lleva hoy y si el escáner está bloqueado hasta mañana */
  async status(userId: string) {
    const now = new Date();
    const { start, tomorrow } = ecuadorDay(now);
    const [todayCount, last, total] = await Promise.all([
      this.prisma.recyclingRecord.count({ where: { userId, createdAt: { gte: start } } }),
      this.prisma.recyclingRecord.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.recyclingRecord.count({ where: { userId } }),
    ]);
    const cooldownLeft = last
      ? Math.max(0, Math.ceil((last.createdAt.getTime() + COOLDOWN_SECONDS * 1000 - now.getTime()) / 1000))
      : 0;
    return {
      todayCount,
      dailyLimit: MAX_SCANS_PER_DAY,
      remaining: Math.max(0, MAX_SCANS_PER_DAY - todayCount),
      blocked: todayCount >= MAX_SCANS_PER_DAY,
      unlocksAt: tomorrow,
      cooldownLeft,
      pointsPerBottle: POINTS_PER_SCAN,
      totalBottles: total,
    };
  }

  history(userId: string) {
    return this.prisma.recyclingRecord.findMany({
      where: { userId },
      include: { greenPoint: { select: { name: true, location: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
