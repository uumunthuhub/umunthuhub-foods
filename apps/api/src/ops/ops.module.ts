import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MetricsService } from './metrics.service.js';
import { OpsController } from './ops.controller.js';
import { RequestLoggingInterceptor } from './request-logging.interceptor.js';

@Global()
@Module({
  controllers: [OpsController],
  providers: [
    MetricsService,
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestLoggingInterceptor,
    },
  ],
  exports: [MetricsService],
})
export class OpsModule {}
