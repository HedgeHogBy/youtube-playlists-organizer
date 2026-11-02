import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { assertValidEnvironment } from './env.validation';
import type { Request, Response, NextFunction } from 'express';

import cookieParser from 'cookie-parser';

async function bootstrap() {
  assertValidEnvironment();
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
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
