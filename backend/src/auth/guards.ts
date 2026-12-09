import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

export interface AuthUser {
  sub: string;
  email: string;
  role: 'USER' | 'OPERATOR' | 'ADMIN';
}

/**
 * Valida "Authorization: Bearer <jwt>" y vuelve a leer el rol de la base:
 * si el admin cambia un rol o la cuenta se elimina, el token viejo deja de servir al instante.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Falta el token');
    let payload: AuthUser;
    try {
      payload = this.jwt.verify<AuthUser>(token);
    } catch {
      throw new UnauthorizedException('Token inválido o vencido');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { role: true, emailVerified: true },
    });
    if (!user?.emailVerified) throw new UnauthorizedException('Sesión no válida');
    req.user = { ...payload, role: user.role };
    return true;
  }
}

export const Roles = (...roles: AuthUser['role'][]) => SetMetadata('roles', roles);

/** Úsalo después de JwtAuthGuard junto con @Roles('ADMIN') */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<string[]>('roles', [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!roles?.length) return true;
    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('Sin permisos');
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
