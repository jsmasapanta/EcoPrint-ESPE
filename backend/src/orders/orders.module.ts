import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { NotificationsService } from '../notifications/notifications.module';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/guards';

// Multiplicador de precio según tamaño
const SIZE_FACTOR: Record<string, number> = { S: 0.8, M: 1, L: 1.5, XL: 2 };

export class CreateOrderDto {
  @IsString() productId!: string;
  @IsString() color!: string;
  @IsString() size!: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  /** Código de un canje de tipo DESCUENTO_PORCENTAJE */
  @IsOptional() @IsString() discountCode?: string;
}

export class RedeemProductDto {
  @IsString() color!: string;
  @IsString() size!: string;
  @IsOptional() @IsString() @MaxLength(300) notes?: string;
}

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus) status!: OrderStatus;
}

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  /** Reclamar una figura del catálogo de premios pagando con puntos */
  async redeemProduct(userId: string, productId: string, dto: RedeemProductDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.active || !product.pointsCost) {
      throw new BadRequestException('Ese producto no es un premio disponible');
    }
    if (!product.colors.includes(dto.color)) throw new BadRequestException('Color no disponible');
    if (!product.sizes.includes(dto.size)) throw new BadRequestException('Tamaño no disponible');
    const cost = product.pointsCost;

    return this.prisma.$transaction(async (tx) => {
      // Condicionales: dos clics a la vez no dejan stock ni puntos negativos
      const stock = await tx.product.updateMany({
        where: { id: productId, stock: { gt: 0 } },
        data: { stock: { decrement: 1 } },
      });
      if (stock.count === 0) throw new BadRequestException('Premio agotado por ahora');
      const pay = await tx.user.updateMany({
        where: { id: userId, points: { gte: cost } },
        data: { points: { decrement: cost } },
      });
      if (pay.count === 0) throw new BadRequestException(`Necesitas ${cost} puntos para este premio`);
      const order = await tx.order.create({
        data: {
          userId,
          productId,
          color: dto.color,
          size: dto.size,
          notes: dto.notes,
          basePrice: product.price,
          discount: product.price,
          total: 0,
          pointsSpent: cost,
        },
        include: { product: true },
      });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      return { order, totalPoints: user.points };
    });
  }

  async setStatus(id: string, status: OrderStatus) {
    const order = await this.prisma.order.update({
      where: { id },
      data: { status },
      include: { product: true },
    });
    const msg: Partial<Record<OrderStatus, [string, string]>> = {
      EN_IMPRESION: ['🖨️ Tu figura se está imprimiendo', `"${order.product.name}" ya está en la impresora 3D.`],
      LISTO: ['✅ ¡Tu figura está lista!', `Retira "${order.product.name}" en el punto de entrega de EcoPrint.`],
      ENTREGADO: ['📦 Pedido entregado', `Gracias por reciclar y disfrutar "${order.product.name}".`],
      CANCELADO: ['✖️ Pedido cancelado', `Tu pedido de "${order.product.name}" fue cancelado.`],
    };
    // Si se cancela un premio, se devuelven los puntos y el stock
    if (status === 'CANCELADO' && order.pointsSpent > 0) {
      await this.prisma.$transaction(async (tx) => {
        // Solo la primera cancelación devuelve (pointsSpent pasa a 0 de forma atómica)
        const claimed = await tx.order.updateMany({ where: { id, pointsSpent: { gt: 0 } }, data: { pointsSpent: 0 } });
        if (claimed.count === 0) return;
        await tx.user.update({ where: { id: order.userId }, data: { points: { increment: order.pointsSpent } } });
        await tx.product.update({ where: { id: order.productId }, data: { stock: { increment: 1 } } });
      });
    }
    if (msg[status]) await this.notifications.notify(order.userId, ...msg[status]!);
    return order;
  }

  async create(userId: string, dto: CreateOrderDto) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product || !product.active) throw new BadRequestException('Producto no disponible');
    if (!product.colors.includes(dto.color)) throw new BadRequestException('Color no disponible');
    if (!product.sizes.includes(dto.size)) throw new BadRequestException('Tamaño no disponible');

    const basePrice = round(product.price * (SIZE_FACTOR[dto.size] ?? 1));

    return this.prisma.$transaction(async (tx) => {
      let discount = 0;
      let redemptionId: string | undefined;
      if (dto.discountCode) {
        const r = await tx.redemption.findUnique({
          where: { code: dto.discountCode.trim().toUpperCase() },
          include: { reward: true },
        });
        if (!r || r.userId !== userId || r.used) {
          throw new BadRequestException('Código de descuento inválido o ya usado');
        }
        if (r.reward.type !== 'DESCUENTO_PORCENTAJE') {
          throw new BadRequestException('Ese cupón no aplica a pedidos');
        }
        // Se marca como usado de forma atómica para evitar doble uso
        const upd = await tx.redemption.updateMany({
          where: { id: r.id, used: false },
          data: { used: true },
        });
        if (upd.count === 0) throw new BadRequestException('Código ya usado');
        discount = round((basePrice * r.reward.value) / 100);
        redemptionId = r.id;
      }
      return tx.order.create({
        data: {
          userId,
          productId: product.id,
          color: dto.color,
          size: dto.size,
          notes: dto.notes,
          basePrice,
          discount,
          total: round(basePrice - discount),
          redemptionId,
        },
        include: { product: true },
      });
    });
  }

  mine(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}

const round = (n: number) => Math.round(n * 100) / 100;

@ApiTags('pedidos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(
    private orders: OrdersService,
    private prisma: PrismaService,
  ) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.orders.create(user.sub, dto);
  }

  @Post('redeem/:productId')
  redeem(@CurrentUser() user: AuthUser, @Param('productId') id: string, @Body() dto: RedeemProductDto) {
    return this.orders.redeemProduct(user.sub, id, dto);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.orders.mine(user.sub);
  }

  // ---- Administración ----
  @Get()
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'OPERATOR')
  all() {
    return this.prisma.order.findMany({
      include: { product: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'OPERATOR')
  setStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.orders.setStatus(id, dto.status);
  }
}

@Module({ controllers: [OrdersController], providers: [OrdersService] })
export class OrdersModule {}
