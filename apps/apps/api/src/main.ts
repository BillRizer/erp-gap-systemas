import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { json, urlencoded } from 'express';

import { AppModule } from './app.module';
import { Configuration } from './config';
import cookieParser from 'cookie-parser';

declare const module: any;

const BODY_PARSER_LIMIT = '2mb';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  // Migrations and seeds run in the container entrypoint (docker-entrypoint.sh)
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  app.use(json({ limit: BODY_PARSER_LIMIT }));
  app.use(urlencoded({ extended: true, limit: BODY_PARSER_LIMIT }));
  app.use(cookieParser());

  const configService = app.get(ConfigService<Configuration>);

  const corsEnabled = process.env.CORS_ENABLED === 'true';

  const frontendUrl = configService.get('frontend.url', { infer: true });

  logger.log(`corsEnabled=${corsEnabled}`);
  logger.log(`frontendUrl=${frontendUrl ? 'configured' : 'unset'}`);
   if (corsEnabled) {
    app.enableCors({
      origin: [frontendUrl],
      credentials: true,
      methods: ['GET', 'POST','PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    });
   }

  const port = configService.get('app.port', { infer: true }) || 3000;

  await app.listen(port);

  logger.log(`Application listening on port ${port}`);
  logger.log(`nodeEnv=${configService.get('app.nodeEnv', { infer: true }) ?? 'undefined'}`);
  
  // Hot Module Replacement (HMR) for development
  if (module.hot) {
    module.hot.accept();
    module.hot.dispose(() => app.close());
  }
}

void bootstrap();
