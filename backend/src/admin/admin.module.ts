import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/guards';
import { decrypt, mask } from '../common/security';
import { impactOf } from '../stats/stats.module';

export class SetRoleDto {
  @IsEnum(Role) role!: Role;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private prisma: PrismaService) {}

  /** Indicadores del panel */
  @Get('stats')
  async stats() {
    const [users, bottles, pointsGiven, orders, revenue, redemptions, byPoint, pending] = await Promise.all([
      this.prisma.user.count({ where: { role: 'USER', emailVerified: true } }),
      this.prisma.recyclingRecord.count(),
      this.prisma.recyclingRecord.aggregate({ _sum: { points: true } }),
      this.prisma.order.count(),
      this.prisma.order.aggregate({ _sum: { total: true }, where: { status: { not: 'CANCELADO' } } }),
      this.prisma.redemption.count(),
      this.prisma.recyclingRecord.groupBy({ by: ['greenPointId'], _count: true }),
      this.prisma.order.count({ where: { status: { in: ['PENDIENTE', 'EN_IMPRESION', 'LISTO'] } } }),
    ]);
    const points = await this.prisma.greenPoint.findMany({ select: { id: true, name: true } });
    // Botellas por día (últimos 14 días, hora de Ecuador)
    const daily = await this.prisma.$queryRaw<{ day: Date; bottles: bigint }[]>`
      SELECT date_trunc('day', "createdAt" - interval '5 hours') AS day, COUNT(*) AS bottles
      FROM "RecyclingRecord"
      WHERE "createdAt" > now() - interval '14 days'
      GROUP BY 1 ORDER BY 1`;
    return {
      users,
      ...impactOf(bottles),
      pointsGiven: pointsGiven._sum.points ?? 0,
      orders,
      pendingOrders: pending,
      revenue: revenue._sum.total ?? 0,
      redemptions,
      bottlesByGreenPoint: byPoint.map((b) => ({
        greenPoint: points.find((p) => p.id === b.greenPointId)?.name,
        bottles: b._count,
      })),
      daily: daily.map((d) => ({ day: d.day.toISOString().slice(0, 10), bottles: Number(d.bottles) })),
    };
  }

  /** Estudiantes registrados. Cédula y celular salen enmascarados. */
  @Get('users')
  async users(@Query('q') q?: string) {
    const rows = await this.prisma.user.findMany({
      where: {
        email: { not: { endsWith: '@anonimo.local' } },
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
                { career: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { _count: { select: { recyclings: true, orders: true } } },
    });
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      points: u.points,
      career: u.career,
      level: u.level,
      cedula: mask(decrypt(u.cedulaEnc)),
      phone: mask(decrypt(u.phoneEnc)),
      emailVerified: u.emailVerified,
      locked: !!u.lockedUntil && u.lockedUntil > new Date(),
      bottles: u._count.recyclings,
      orders: u._count.orders,
      createdAt: u.createdAt,
    }));
  }

  @Patch('users/:id/role')
  async setRole(@CurrentUser() me: AuthUser, @Param('id') id: string, @Body() dto: SetRoleDto) {
    if (id === me.sub) throw new BadRequestException('No puedes cambiar tu propio rol');
    const u = await this.prisma.user.update({ where: { id }, data: { role: dto.role } });
    return { id: u.id, role: u.role };
  }

  @Patch('users/:id/unlock')
  async unlock(@Param('id') id: string) {
    await this.prisma.user.update({ where: { id }, data: { failedLogins: 0, lockedUntil: null } });
    return { ok: true };
  }
}

@Module({ controllers: [AdminController] })
export class AdminModule {}
