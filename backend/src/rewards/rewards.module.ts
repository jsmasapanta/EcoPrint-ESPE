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
import { ApiBearerAuth, ApiTags, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { RewardType } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/guards';

export class CreateRewardDto {
  @IsString() name!: string;
  @IsString() description!: string;
  @IsEnum(RewardType) type!: RewardType;
  @IsNumber() @Min(0) value!: number;
  @IsInt() @Min(1) cost!: number;
  @IsOptional() @IsInt() @Min(0) stock?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class UpdateRewardDto extends PartialType(CreateRewardDto) {}

@Injectable()
export class RewardsService {
  constructor(private prisma: PrismaService) {}

  async redeem(userId: string, rewardId: string) {
    return this.prisma.$transaction(async (tx) => {
      const reward = await tx.reward.findUnique({ where: { id: rewardId } });
      if (!reward || !reward.active) throw new BadRequestException('Recompensa no disponible');

      // Descuentos condicionales: evitan saldo negativo o stock negativo con clics simultáneos
      const stock = await tx.reward.updateMany({
        where: { id: rewardId, stock: { gt: 0 } },
        data: { stock: { decrement: 1 } },
      });
      if (stock.count === 0) throw new BadRequestException('Recompensa agotada');

      const pay = await tx.user.updateMany({
        where: { id: userId, points: { gte: reward.cost } },
        data: { points: { decrement: reward.cost } },
      });
      if (pay.count === 0) throw new BadRequestException('No tienes puntos suficientes');

      const code = 'ECO-' + randomBytes(4).toString('hex').toUpperCase();
      const redemption = await tx.redemption.create({
        data: { userId, rewardId, code },
        include: { reward: true },
      });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      return { redemption, totalPoints: user.points };
    });
  }
}

@ApiTags('canjes')
@Controller()
export class RewardsController {
  constructor(
    private rewards: RewardsService,
    private prisma: PrismaService,
  ) {}

  @Get('rewards')
  list() {
    return this.prisma.reward.findMany({ where: { active: true }, orderBy: { cost: 'asc' } });
  }

  @Post('rewards/:id/redeem')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  redeem(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.rewards.redeem(user.sub, id);
  }

  @Get('redemptions/mine')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.prisma.redemption.findMany({
      where: { userId: user.sub },
      include: { reward: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ---- Administración ----
  @Post('rewards')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  create(@Body() dto: CreateRewardDto) {
    return this.prisma.reward.create({ data: dto });
  }

  @Patch('rewards/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateRewardDto) {
    return this.prisma.reward.update({ where: { id }, data: dto });
  }

  /** El personal marca un cupón como usado al entregarlo (ej. en el bar) */
  @Post('admin/redemptions/:code/use')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'OPERATOR')
  async use(@Param('code') code: string) {
    const r = await this.prisma.redemption.updateMany({
      where: { code: code.toUpperCase(), used: false },
      data: { used: true },
    });
    if (r.count === 0) throw new BadRequestException('Código inexistente o ya usado');
    return { ok: true };
  }
}

@Module({ controllers: [RewardsController], providers: [RewardsService] })
export class RewardsModule {}
