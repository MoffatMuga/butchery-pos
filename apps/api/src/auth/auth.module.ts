import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailAuthService } from './email-auth.service';
import { MailService } from '../common/mailer';
import { AuthGuard } from './auth.guard';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) throw new Error('JWT_SECRET is not set (see .env.example)');
        return { secret, signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN') ?? '30d' } };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, EmailAuthService, MailService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [AuthService, EmailAuthService, MailService, JwtModule],
})
export class AuthModule {}
