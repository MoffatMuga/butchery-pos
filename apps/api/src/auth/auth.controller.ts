import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { AvatarDto, ChangePasswordDto, CheckPhoneDto, LoginDto, RegisterDto } from './auth.dto';
import { CurrentUser, Public } from './decorators';
import { AuthUser } from './auth.types';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.phone, dto.password);
  }

  /** First step of signing in: is there an account for this number? Rate limited, since it can be asked by anyone. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('check-phone')
  checkPhone(@Body() dto: CheckPhoneDto) {
    return this.auth.checkPhone(dto.phone);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('avatar')
  avatar(@CurrentUser() user: AuthUser, @Body() dto: AvatarDto) {
    return this.auth.setAvatar(user.id, dto.avatar ?? null);
  }

  /** Open to anyone, so it is strictly rate limited: 5 new shops per hour from one address */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('change-password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(user.id, dto);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
