import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module';
import { Configuration } from './config';

declare const module: any;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Get the ConfigService
  const configService = app.get(ConfigService<Configuration>);

  // Application port
  const port = configService.get('app.port', { infer: true }) || 3000;

  await app.listen(port);

  console.log(`🚀 WORKER running on port ${port}`);
  console.log(`🌍 Environment: ${configService.get('app.nodeEnv', { infer: true })}`);

  // Hot Module Replacement (HMR) for development
  if (module.hot) {
    module.hot.accept();
    module.hot.dispose(() => app.close());
  }
}

void bootstrap();
