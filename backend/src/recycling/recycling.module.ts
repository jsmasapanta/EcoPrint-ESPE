import {
  Body,
  Controller,
  Get,
  Header,
  Patch,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, PartialType } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsBoolean, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { randomBytes } from 'crypto';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/guards';
import { QR_REFRESH_SECONDS, QrService } from './qr.service';
import { RecyclingService } from './recycling.service';
import { kioskHtml } from './kiosk.html';
import { mapHtml } from './map.html';

export class ScanDto {
  @IsString() @MaxLength(300) token!: string;
}

export class CreateGreenPointDto {
  @IsString() @MaxLength(80) name!: string;
  @IsString() @MaxLength(160) location!: string;
  @IsOptional() @IsNumber() @Min(-90) @Max(90) latitude?: number;
  @IsOptional() @IsNumber() @Min(-180) @Max(180) longitude?: number;
}
export class UpdateGreenPointDto extends PartialType(CreateGreenPointDto) {
  @IsOptional() @IsBoolean() active?: boolean;
}

const publicGreenPoint = {
  id: true,
  name: true,
  location: true,
  latitude: true,
  longitude: true,
} as const;

@ApiTags('reciclaje')
@Controller()
export class RecyclingController {
  constructor(
    private recycling: RecyclingService,
    private qr: QrService,
    private prisma: PrismaService,
  ) {}

  @Get('green-points')
  async greenPoints() {
    const points = await this.prisma.greenPoint.findMany({
      where: { active: true },
      select: { ...publicGreenPoint, _count: { select: { recyclings: true } } },
    });
    // Botellas recibidas en cada punto: se muestra en la ficha del mapa
    return points.map(({ _count, ...p }) => ({ ...p, bottles: _count.recyclings }));
  }

  @Post('recycling/scan')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  scan(@CurrentUser() user: AuthUser, @Body() dto: ScanDto) {
    return this.recycling.scan(user.sub, dto.token);
  }

  @Get('recycling/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  status(@CurrentUser() user: AuthUser) {
    return this.recycling.status(user.sub);
  }

  @Get('recycling/achievements')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  achievements(@CurrentUser() user: AuthUser) {
    return this.recycling.achievements(user.sub);
  }

  @Get('recycling/history')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  history(@CurrentUser() user: AuthUser) {
    return this.recycling.history(user.sub);
  }

  // ---- Administración de puntos verdes ----
  @Get('admin/green-points')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  adminList() {
    // Incluye kioskKey para que el admin abra la pantalla del QR; nunca el secret
    return this.prisma.greenPoint.findMany({
      select: { ...publicGreenPoint, kioskKey: true, active: true },
    });
  }

  @Post('admin/green-points')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  create(@Body() dto: CreateGreenPointDto) {
    return this.prisma.greenPoint.create({
      data: {
        ...dto,
        secret: randomBytes(32).toString('hex'),
        kioskKey: randomBytes(16).toString('hex'),
      },
      select: { ...publicGreenPoint, kioskKey: true },
    });
  }

  @Patch('admin/green-points/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateGreenPointDto) {
    return this.prisma.greenPoint.update({
      where: { id },
      data: dto,
      select: { ...publicGreenPoint, kioskKey: true, active: true },
    });
  }

  /** Mapa de los puntos verdes (Leaflet + OpenStreetMap). La web y la app lo muestran embebido. */
  @Get('mapa')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async map(@Query('theme') theme?: string) {
    const points = await this.prisma.greenPoint.findMany({ where: { active: true }, select: publicGreenPoint });
    return mapHtml(points, theme === 'dark');
  }
}

/**
 * Pantalla del punto verde (tablet/celular viejo junto al contenedor).
 * Abre /kiosk/<kioskKey> y muestra un QR que cambia solo.
 */
@ApiTags('kiosko')
@Controller('kiosk')
export class KioskController {
  constructor(
    private qr: QrService,
    private prisma: PrismaService,
  ) {}

  private async point(key: string) {
    const gp = await this.prisma.greenPoint.findUnique({ where: { kioskKey: key } });
    if (!gp || !gp.active) throw new NotFoundException('Punto verde no encontrado');
    return gp;
  }

  @Get(':key')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async page(@Param('key') key: string) {
    const gp = await this.point(key);
    return kioskHtml(gp.name, gp.location, key);
  }

  /**
   * Devuelve un QR nuevo cuando el anterior ya se usó o está por vencer.
   * La pantalla lo consulta cada 2 s.
   */
  @Get(':key/qr')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async current(
    @Param('key') key: string,
    @Query('prev') prevNonce?: string,
    @Query('exp') prevExp?: string,
  ) {
    const gp = await this.point(key);
    const now = Date.now() / 1000;
    if (prevNonce && prevExp && Number(prevExp) - now > 15) {
      const used = await this.prisma.recyclingRecord.findUnique({ where: { nonce: prevNonce } });
      if (!used) return { unchanged: true };
    }
    const { token, nonce, exp } = this.qr.issue(gp);
    const image = await QRCode.toDataURL(token, { width: 420, margin: 1, errorCorrectionLevel: 'M' });
    return { unchanged: false, nonce, exp, image, token, refreshSeconds: QR_REFRESH_SECONDS };
  }
}

@Module({
  controllers: [RecyclingController, KioskController],
  providers: [RecyclingService, QrService],
})
export class RecyclingModule {}
