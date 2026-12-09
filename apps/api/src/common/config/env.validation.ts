export interface ValidatedEnv {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  PAYCHANGU_SECRET_KEY?: string;
  PAYCHANGU_WEBHOOK_SECRET?: string;
  REDIS_URL?: string;
  GEMINI_API_KEY?: string;
  AI_MODEL?: string;
  CORS_ORIGINS: string[];
}

const VALID_NODE_ENVS = new Set(['development', 'production', 'test']);

/**
 * Validates environment variables at application startup.
 * Enforces required database and auth variables in non-test environments.
 */
export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  const rawNodeEnv =
    typeof config['NODE_ENV'] === 'string' && config['NODE_ENV'].trim() !== ''
      ? config['NODE_ENV'].trim()
      : 'development';

  if (!VALID_NODE_ENVS.has(rawNodeEnv)) {
    throw new Error(
      `Invalid NODE_ENV "${rawNodeEnv}". Expected development, production, or test.`,
    );
  }

  const nodeEnv = rawNodeEnv as ValidatedEnv['NODE_ENV'];
  const rawPort = config['PORT'];
  const port =
    rawPort === undefined || rawPort === ''
      ? 4000
      : Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${String(rawPort)}". Expected integer 1-65535.`);
  }

  const databaseUrl = readOptionalString(config['DATABASE_URL']);
  const supabaseUrl = readOptionalString(config['SUPABASE_URL']);
  const supabaseServiceRoleKey = readOptionalString(
    config['SUPABASE_SERVICE_ROLE_KEY'],
  );
  const paychanguSecretKey = readOptionalString(config['PAYCHANGU_SECRET_KEY']);
  const paychanguWebhookSecret = readOptionalString(
    config['PAYCHANGU_WEBHOOK_SECRET'],
  );
  const redisUrl = readOptionalString(config['REDIS_URL']);
  const geminiApiKey = readOptionalString(config['GEMINI_API_KEY']);
  const aiModel = readOptionalString(config['AI_MODEL']);

  if (nodeEnv === 'production') {
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required in production.');
    }
    if (!supabaseUrl || !supabaseServiceRoleKey) {
      throw new Error(
        'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production.',
      );
    }
  }

  const rawOrigins = readOptionalString(config['CORS_ORIGINS']);
  const corsOrigins = rawOrigins
    ? rawOrigins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : ['http://localhost:3000', 'http://localhost:3001'];

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_SERVICE_ROLE_KEY: supabaseServiceRoleKey,
    PAYCHANGU_SECRET_KEY: paychanguSecretKey,
    PAYCHANGU_WEBHOOK_SECRET: paychanguWebhookSecret,
    REDIS_URL: redisUrl,
    GEMINI_API_KEY: geminiApiKey,
    AI_MODEL: aiModel,
    CORS_ORIGINS: corsOrigins,
  };
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

