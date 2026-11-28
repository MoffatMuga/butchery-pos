import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

/** A public server must never run with a guessable signing secret: anyone could forge a super admin login. */
function assertSafeSecrets() {
  if (process.env.NODE_ENV !== 'production') return;
  const secret = process.env.JWT_SECRET ?? '';
  if (secret.length < 32 || secret.startsWith('change-me')) {
    throw new Error('JWT_SECRET must be a random string of at least 32 characters in production (openssl rand -hex 32)');
  }
}

async function bootstrap() {
  assertSafeSecrets();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Behind Render's proxy, so the rate limiter sees each visitor's real address, not the proxy's
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.useBodyParser('json', { limit: '1mb' });
  // The phone app does not send an Origin header and the website calls the API from its own server,
  // so browsers never need to call this API directly. Open it up only if CORS_ORIGINS is set.
  const origins = (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  if (origins.length > 0) app.enableCors({ origin: origins });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`API running on http://localhost:${port}`);
}
bootstrap();
