import { Body, Controller, Delete, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import {
  CAREERS,
  ChangePasswordDto,
  DeleteAccountDto,
  LEVELS,
  LoginDto,
  RegisterDto,
  ResendDto,
  UpdateProfileDto,
  VerifyDto,
} from './auth.dto';
import { AuthUser, CurrentUser, JwtAuthGuard } from './guards';

const STRICT = { default: { ttl: 60_000, limit: 10 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  /** Listas para los formularios de la web y la app */
  @Get('options')
  options() {
    return { careers: CAREERS, levels: LEVELS, emailDomain: process.env.ALLOWED_EMAIL_DOMAIN ?? 'espe.edu.ec' };
  }

  @Post('register')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('verify')
  @Throttle(STRICT)
  verify(@Body() dto: VerifyDto) {
    return this.auth.verify(dto);
  }

  @Post('resend')
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  resend(@Body() dto: ResendDto) {
    return this.auth.resend(dto.email);
  }

  @Post('login')
  @Throttle(STRICT)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.sub);
  }

  @Patch('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(user.sub, dto);
  }

  @Post('me/password')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle(STRICT)
  password(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(user.sub, dto);
  }

  @Delete('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle(STRICT)
  remove(@CurrentUser() user: AuthUser, @Body() dto: DeleteAccountDto) {
    return this.auth.deleteAccount(user.sub, dto.password);
  }
}
