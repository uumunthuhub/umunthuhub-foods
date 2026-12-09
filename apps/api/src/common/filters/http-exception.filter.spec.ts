import { describe, it, expect, vi } from 'vitest';
import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { AllExceptionsFilter } from './http-exception.filter.js';

function createMockHost(url = '/api/v1/test') {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const response = { status };
  const request = { url };

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('AllExceptionsFilter', () => {
  it('formats HttpException with standard error payload', () => {
    const filter = new AllExceptionsFilter();
    const { host, status, json } = createMockHost('/api/v1/orders');

    filter.catch(new BadRequestException(['field is required']), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        message: ['field is required'],
        path: '/api/v1/orders',
      }),
    );
  });

  it('formats unexpected errors as 500 Internal Server Error', () => {
    const filter = new AllExceptionsFilter();
    const { host, status, json } = createMockHost('/api/v1/boom');

    filter.catch(new Error('Database down'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        error: 'Internal Server Error',
        path: '/api/v1/boom',
      }),
    );
  });
});

