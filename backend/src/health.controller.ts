import { Controller, Get } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

// Usado por Railway/Azure para saber si el servicio está vivo
@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', time: new Date().toISOString() };
  }
}
