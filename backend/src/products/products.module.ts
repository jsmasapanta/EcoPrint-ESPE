import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, PartialType } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsInt,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/guards';

export class CreateProductDto {
  @IsString() @MaxLength(80) name!: string;
  @IsString() @MaxLength(500) description!: string;
  @IsString() @MaxLength(40) category!: string;
  /** URL https o foto subida (data URL, máx. ~500 KB) */
  @Matches(/^(https:\/\/\S+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/, { message: 'Imagen no válida' })
  @MaxLength(700_000)
  imageUrl!: string;
  @IsString() @MaxLength(40) dimensions!: string;
  @IsNumber() @Min(0) price!: number;
  /** Puntos para reclamarlo como premio; vacío = solo venta */
  @IsOptional() @IsInt() @Min(1) pointsCost?: number;
  @IsOptional() @IsInt() @Min(0) stock?: number;
  @IsArray() @ArrayNotEmpty() @IsString({ each: true }) colors!: string[];
  @IsArray() @ArrayNotEmpty() @IsString({ each: true }) sizes!: string[];
  @IsOptional() @IsBoolean() active?: boolean;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

@ApiTags('catálogo')
@Controller('products')
export class ProductsController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list(@Query('category') category?: string, @Query('q') q?: string, @Query('prizes') prizes?: string) {
    return this.prisma.product.findMany({
      where: {
        active: true,
        ...(category ? { category } : {}),
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
        ...(prizes ? { pointsCost: { not: null } } : {}),
      },
      orderBy: prizes ? { pointsCost: 'asc' } : { createdAt: 'desc' },
    });
  }

  /** Admin: incluye los desactivados */
  @Get('admin/all')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  all() {
    return this.prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
  }

  @Get('categories')
  async categories() {
    const rows = await this.prisma.product.findMany({
      where: { active: true },
      distinct: ['category'],
      select: { category: true },
    });
    return rows.map((r) => r.category);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.prisma.product.findUniqueOrThrow({ where: { id } });
  }

  // ---- Solo administradores ----
  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  create(@Body() dto: CreateProductDto) {
    return this.prisma.product.create({ data: dto });
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.prisma.product.update({ where: { id }, data: dto });
  }

  /** Desactiva (no borra) para no romper pedidos existentes */
  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.prisma.product.update({ where: { id }, data: { active: false } });
  }
}

@Module({ controllers: [ProductsController] })
export class ProductsModule {}
