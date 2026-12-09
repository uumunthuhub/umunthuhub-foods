import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { MetricsService } from './metrics.service.js';

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  constructor(
    @Inject(MetricsService) private readonly metrics: MetricsService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const requestId =
      (req.headers['x-request-id'] as string | undefined) || randomUUID();
    res.setHeader('x-request-id', requestId);

    const startedAt = performance.now();
    const tenantId = req.headers['x-tenant-id'] as string | undefined;

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Number((performance.now() - startedAt).toFixed(2));
          this.metrics.recordRequest(durationMs, res.statusCode);
          if (process.env['NODE_ENV'] !== 'test') {
            this.logger.log(
              JSON.stringify({
                requestId,
                method: req.method,
                path: req.originalUrl,
                statusCode: res.statusCode,
                durationMs,
                ...(tenantId ? { tenantId } : {}),
              }),
            );
          }
        },
        error: (err: unknown) => {
          const durationMs = Number((performance.now() - startedAt).toFixed(2));
          const statusCode =
            typeof (err as { getStatus?: () => number })?.getStatus === 'function'
              ? (err as { getStatus: () => number }).getStatus()
              : 500;
          this.metrics.recordRequest(durationMs, statusCode);
          this.metrics.recordError({
            timestamp: new Date().toISOString(),
            path: req.originalUrl,
            method: req.method,
            statusCode,
            message: err instanceof Error ? err.message : 'Unknown error',
            requestId,
          });
        },
      }),
    );
  }
}
