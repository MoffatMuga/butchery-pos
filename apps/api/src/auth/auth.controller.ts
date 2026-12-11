import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { EmailAuthService } from './email-auth.service';
import { AvatarDto, DeleteAccountDto, ChangePasswordDto, CheckPhoneDto, ForgotDto, LoginDto, RegisterDto, ResetDto, SendCodeDto, ShopDto, SignupDto, VerifyEmailDto } from './auth.dto';
import { CurrentUser, Public } from './decorators';
import { AuthUser } from './auth.types';

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private emailAuth: EmailAuthService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.identifier ?? dto.phone ?? '', dto.password);
  }

  /** First step of signing in: is there an account for this number? Rate limited, since it can be asked by anyone. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('check-phone')
  checkPhone(@Body() dto: CheckPhoneDto) {
    return this.auth.checkAccount(dto.identifier ?? dto.phone ?? '');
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

  /** Sign up, step 1: name, email and password. Emails a code, and signs the person in so they can finish. */
  @Public()
  @Throttle({ default: { limit: 8, ttl: 3_600_000 } })
  @Post('signup')
  signup(@Body() dto: SignupDto) {
    return this.auth.signup(dto);
  }

  /** Sign up, step 3 (after the email code): the shop itself. */
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  @Post('shop')
  shop(@CurrentUser() user: AuthUser, @Body() dto: ShopDto) {
    return this.auth.createShop(user.id, dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('change-password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(user.id, dto);
  }

  /** Signed in: email a confirmation code (setting or changing the email first if one is given). */
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @HttpCode(200)
  @Post('email/send-code')
  sendCode(@CurrentUser() user: AuthUser, @Body() dto: SendCodeDto) {
    return this.emailAuth.sendVerification(user.id, dto.email);
  }

  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  @HttpCode(200)
  @Post('email/verify')
  verifyEmail(@CurrentUser() user: AuthUser, @Body() dto: VerifyEmailDto) {
    return this.emailAuth.verify(user.id, dto.code);
  }

  /** Forgot password, step 1. Always answers ok. */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @HttpCode(200)
  @Post('forgot')
  forgot(@Body() dto: ForgotDto) {
    return this.emailAuth.forgot(dto.identifier ?? dto.phone ?? '');
  }

  /** Forgot password, step 2: the code from the email and a new password. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  @HttpCode(200)
  @Post('reset')
  reset(@Body() dto: ResetDto) {
    return this.emailAuth.reset(dto.identifier ?? dto.phone ?? '', dto.code, dto.newPassword);
  }

  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @HttpCode(200)
  @Post('delete-account')
  deleteAccount(@CurrentUser() user: AuthUser, @Body() dto: DeleteAccountDto) {
    return this.auth.deleteAccount(user.id, dto.password);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
