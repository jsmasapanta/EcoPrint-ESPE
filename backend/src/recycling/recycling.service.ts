import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QrService } from './qr.service';
import { ecuadorDay, ECUADOR_OFFSET_MS } from '../common/security';

// 1 botella = 1 punto
const POINTS_PER_SCAN = Number(process.env.POINTS_PER_SCAN ?? 1);
const COOLDOWN_SECONDS = Number(process.env.SCAN_COOLDOWN_SECONDS ?? 60);
export const MAX_SCANS_PER_DAY = Number(process.env.MAX_SCANS_PER_DAY ?? 8);

/** Día calendario de Ecuador (AAAA-MM-DD) de una fecha */
const dayKey = (d: Date) => new Date(d.getTime() + ECUADOR_OFFSET_MS).toISOString().slice(0, 10);

/** Racha actual (días seguidos hasta hoy o ayer) y la mejor racha, a partir de las fechas de reciclaje */
export function streaks(dates: Date[], now = new Date()) {
  const days = [...new Set(dates.map(dayKey))].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of days) {
    run = prev && Date.parse(d) - Date.parse(prev) === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  const current = prev === today || prev === yesterday ? run : 0;
  return { current, best, recycledToday: prev === today };
}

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
            message: `¡Gracias por reciclar! +${POINTS_PER_SCAN} punto${POINTS_PER_SCAN === 1 ? '' : 's'}`,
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

  /** Racha y logros calculados desde el historial (sin tablas nuevas) */
  async achievements(userId: string) {
    const [records, points, prizes] = await Promise.all([
      this.prisma.recyclingRecord.findMany({ where: { userId }, select: { createdAt: true, greenPointId: true } }),
      this.prisma.greenPoint.count(),
      this.prisma.order.count({ where: { userId, pointsSpent: { gt: 0 } } }),
    ]);
    const total = records.length;
    const visited = new Set(records.map((r) => r.greenPointId)).size;
    const streak = streaks(records.map((r) => r.createdAt));
    const goal = (id: string, title: string, description: string, icon: string, progress: number, target: number) => ({
      id, title, description, icon, progress: Math.min(progress, target), goal: target, unlocked: progress >= target,
    });
    return {
      streak,
      achievements: [
        goal('primera', 'Primera botella', 'Recicla tu primera botella', 'water', total, 1),
        goal('diez', 'Reciclador', 'Recicla 10 botellas', 'leaf', total, 10),
        goal('cincuenta', 'Guardián verde', 'Recicla 50 botellas', 'earth', total, 50),
        goal('cien', 'Héroe del planeta', 'Recicla 100 botellas', 'trophy', total, 100),
        goal('racha3', 'Constante', 'Recicla 3 días seguidos', 'flame', streak.best, 3),
        goal('racha7', 'Imparable', 'Recicla 7 días seguidos', 'flash', streak.best, 7),
        goal('explorador', 'Explorador', 'Recicla en todos los puntos verdes', 'map', visited, Math.max(1, points)),
        goal('premio', 'Primer premio', 'Canjea tu primer premio en 3D', 'gift', prizes, 1),
      ],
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
