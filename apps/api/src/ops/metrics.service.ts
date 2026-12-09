import { Injectable } from '@nestjs/common';

export interface TrackedErrorEvent {
  timestamp: string;
  path: string;
  method: string;
  statusCode: number;
  message: string;
  requestId?: string;
}

@Injectable()
export class MetricsService {
  private readonly startedAt = Date.now();
  private totalRequests = 0;
  private totalErrors = 0;
  private total5xxErrors = 0;
  private totalDurationMs = 0;
  private maxDurationMs = 0;
  private readonly recentErrors: TrackedErrorEvent[] = [];
  private readonly maxRecentErrors = 100;

  recordRequest(durationMs: number, statusCode: number): void {
    this.totalRequests += 1;
    this.totalDurationMs += durationMs;
    if (durationMs > this.maxDurationMs) {
      this.maxDurationMs = durationMs;
    }
    if (statusCode >= 400) {
      this.totalErrors += 1;
    }
    if (statusCode >= 500) {
      this.total5xxErrors += 1;
    }
  }

  recordError(event: TrackedErrorEvent): void {
    this.recentErrors.unshift(event);
    if (this.recentErrors.length > this.maxRecentErrors) {
      this.recentErrors.length = this.maxRecentErrors;
    }
  }

  getSnapshot() {
    const uptimeSeconds = Math.floor((Date.now() - this.startedAt) / 1000);
    const avgDurationMs =
      this.totalRequests > 0
        ? Number((this.totalDurationMs / this.totalRequests).toFixed(2))
        : 0;
    const mem = process.memoryUsage();

    return {
      uptimeSeconds,
      requests: {
        total: this.totalRequests,
        errors4xxAnd5xx: this.totalErrors,
        errors5xx: this.total5xxErrors,
        avgDurationMs,
        maxDurationMs: Number(this.maxDurationMs.toFixed(2)),
      },
      memory: {
        rssBytes: mem.rss,
        heapUsedBytes: mem.heapUsed,
        heapTotalBytes: mem.heapTotal,
      },
      recentErrors: this.recentErrors.slice(0, 25),
    };
  }

  toPrometheusText(): string {
    const snap = this.getSnapshot();
    return [
      '# HELP umunthuhub_http_requests_total Total HTTP requests handled',
      '# TYPE umunthuhub_http_requests_total counter',
      `umunthuhub_http_requests_total ${snap.requests.total}`,
      '# HELP umunthuhub_http_errors_total Total HTTP 4xx/5xx responses',
      '# TYPE umunthuhub_http_errors_total counter',
      `umunthuhub_http_errors_total ${snap.requests.errors4xxAnd5xx}`,
      '# HELP umunthuhub_http_5xx_total Total HTTP 5xx responses',
      '# TYPE umunthuhub_http_5xx_total counter',
      `umunthuhub_http_5xx_total ${snap.requests.errors5xx}`,
      '# HELP umunthuhub_http_request_duration_ms_avg Average HTTP request duration in ms',
      '# TYPE umunthuhub_http_request_duration_ms_avg gauge',
      `umunthuhub_http_request_duration_ms_avg ${snap.requests.avgDurationMs}`,
      '# HELP umunthuhub_process_uptime_seconds Process uptime in seconds',
      '# TYPE umunthuhub_process_uptime_seconds gauge',
      `umunthuhub_process_uptime_seconds ${snap.uptimeSeconds}`,
      '# HELP umunthuhub_memory_rss_bytes Resident set size in bytes',
      '# TYPE umunthuhub_memory_rss_bytes gauge',
      `umunthuhub_memory_rss_bytes ${snap.memory.rssBytes}`,
    ].join('\n');
  }
}
