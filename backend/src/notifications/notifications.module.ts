import { Controller, Get, Global, Injectable, Module, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, CurrentUser, JwtAuthGuard } from '../auth/guards';

/** Avisos dentro de la app (pedido listo, premio entregado, bienvenida) */
@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  notify(userId: string, title: string, body: string) {
    return this.prisma.notification.create({ data: { userId, title, body } });
  }
}

@ApiTags('avisos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private prisma: PrismaService) {}

  @Get('mine')
  async mine(@CurrentUser() user: AuthUser) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId: user.sub },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.notification.count({ where: { userId: user.sub, read: false } }),
    ]);
    return { items, unread };
  }

  @Post('read-all')
  async readAll(@CurrentUser() user: AuthUser) {
    await this.prisma.notification.updateMany({ where: { userId: user.sub, read: false }, data: { read: true } });
    return { ok: true };
  }
}

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
