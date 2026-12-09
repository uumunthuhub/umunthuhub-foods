import { beforeEach, describe, expect, it } from 'vitest';
import { MetricsService } from './metrics.service.js';

describe('MetricsService', () => {
  let service: MetricsService;

  beforeEach(() => {
    service = new MetricsService();
  });

  it('records request counts, durations, and 4xx/5xx error totals', () => {
    service.recordRequest(10, 200);
    service.recordRequest(30, 404);
    service.recordRequest(50, 500);

    const snap = service.getSnapshot();
    expect(snap.requests.total).toBe(3);
    expect(snap.requests.errors4xxAnd5xx).toBe(2);
    expect(snap.requests.errors5xx).toBe(1);
    expect(snap.requests.avgDurationMs).toBe(30);
    expect(snap.requests.maxDurationMs).toBe(50);
  });

  it('caps recent errors buffer at 100 entries', () => {
    for (let i = 0; i < 120; i++) {
      service.recordError({
        timestamp: new Date().toISOString(),
        path: `/api/v1/test/${i}`,
        method: 'GET',
        statusCode: 500,
        message: `err-${i}`,
      });
    }

    const snap = service.getSnapshot();
    expect(snap.recentErrors).toHaveLength(25);
    expect(snap.recentErrors[0]?.message).toBe('err-119');
  });

  it('formats Prometheus exposition text', () => {
    service.recordRequest(25, 200);
    const text = service.toPrometheusText();
    expect(text).toContain('umunthuhub_http_requests_total 1');
    expect(text).toContain('umunthuhub_http_request_duration_ms_avg 25');
  });
});
