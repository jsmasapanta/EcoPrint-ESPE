import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, CurrentUser, JwtAuthGuard } from '../auth/guards';
import { ecuadorDay } from '../common/security';

// Estimaciones para mostrar el impacto (botella PET de 500 ml ≈ 25 g; reciclar 1 kg de PET evita ≈ 1,5 kg de CO2)
export const KG_PET_PER_BOTTLE = 0.025;
export const KG_CO2_PER_KG_PET = 1.5;

export const impactOf = (bottles: number) => ({
  bottles,
  kgPet: Math.round(bottles * KG_PET_PER_BOTTLE * 100) / 100,
  kgCo2: Math.round(bottles * KG_PET_PER_BOTTLE * KG_CO2_PER_KG_PET * 100) / 100,
});

/** "María José Pérez López" → "María José P." para no exponer nombres completos en el ranking */
const shortName = (n: string) => {
  const parts = n.split(' ');
  return parts.length > 2 ? `${parts[0]} ${parts[1]} ${parts[2][0]}.` : parts.length === 2 ? `${parts[0]} ${parts[1][0]}.` : n;
};

@ApiTags('impacto')
@Controller('stats')
export class StatsController {
  constructor(private prisma: PrismaService) {}

  /** Público: lo que se ve en la portada */
  @Get('impact')
  async impact() {
    const [bottles, students, points] = await Promise.all([
      this.prisma.recyclingRecord.count(),
      this.prisma.user.count({ where: { role: 'USER', emailVerified: true } }),
      this.prisma.greenPoint.count({ where: { active: true } }),
    ]);
    return { ...impactOf(bottles), students, greenPoints: points };
  }

  /** Top 10 del mes y botellas por carrera */
  @Get('ranking')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async ranking(@CurrentUser() me: AuthUser) {
    const { start } = ecuadorDay();
    const monthStart = new Date(start);
    monthStart.setUTCDate(1);

    const top = await this.prisma.recyclingRecord.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: monthStart } },
      _count: true,
      orderBy: { _count: { userId: 'desc' } },
      take: 10,
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: top.map((t) => t.userId) } },
      select: { id: true, name: true, career: true },
    });
    const byCareer = await this.prisma.$queryRaw<{ career: string; bottles: bigint }[]>`
      SELECT COALESCE(u.career, 'Sin carrera') AS career, COUNT(*) AS bottles
      FROM "RecyclingRecord" r JOIN "User" u ON u.id = r."userId"
      GROUP BY 1 ORDER BY 2 DESC LIMIT 10`;

    return {
      since: monthStart,
      top: top.map((t, i) => {
        const u = users.find((x) => x.id === t.userId);
        return {
          position: i + 1,
          name: shortName(u?.name ?? '—'),
          career: u?.career,
          bottles: t._count,
          isMe: t.userId === me.sub,
        };
      }),
      byCareer: byCareer.map((c) => ({ career: c.career, ...impactOf(Number(c.bottles)) })),
    };
  }
}

@Module({ controllers: [StatsController] })
export class StatsModule {}
