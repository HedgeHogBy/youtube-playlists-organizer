import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { assertValidEnvironment } from './env.validation';

import cookieParser from 'cookie-parser';

async function bootstrap() {
  assertValidEnvironment();
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap();
