import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { assertValidEnvironment } from './env.validation';
import type { Request, Response, NextFunction } from 'express';

import cookieParser from 'cookie-parser';

async function bootstrap() {
  assertValidEnvironment();
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  // Number of trusted reverse-proxy hops in front of the app (Cloud Run /
  // front-end rewrite). Used by Express to derive `req.ip` from X-Forwarded-For.
  const trustProxyHops = Number.parseInt(
    process.env.TRUST_PROXY_HOPS ?? '1',
    10,
  );
  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', Number.isNaN(trustProxyHops) ? 1 : trustProxyHops);
  app.use(cookieParser());
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap();
