import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { JwtAuthGuard, RolesGuard } from './guards';

function jwtSecret() {
  const s = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && (!s || s.length < 32 || s.startsWith('cambia'))) {
    throw new Error('JWT_SECRET debe ser un texto aleatorio de 32+ caracteres (openssl rand -hex 32)');
  }
  return s ?? 'solo-para-desarrollo-local';
}

@Global()
@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: jwtSecret(),
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, MailService, JwtAuthGuard, RolesGuard],
  exports: [JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
