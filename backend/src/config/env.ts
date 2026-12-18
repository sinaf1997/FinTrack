import dotenv from 'dotenv';

dotenv.config();

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const port = Number(process.env.PORT ?? 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

export const PORT: number = port;
export const DATABASE_URL: string = required('DATABASE_URL');
export const JWT_SECRET: string = required('JWT_SECRET');
export const JWT_REFRESH_SECRET: string = required('JWT_REFRESH_SECRET');
export const CLIENT_URL: string = required('CLIENT_URL');
const configuredAiServiceUrl = process.env.AI_SERVICE_URL?.trim();
export const AI_SERVICE_URL = configuredAiServiceUrl || 'http://127.0.0.1:8001';
export const AI_INTERNAL_KEY = process.env.AI_INTERNAL_KEY?.trim() ?? '';
const configuredAiTimeout = process.env.AI_TIMEOUT_MS?.trim();
export const AI_TIMEOUT_MS = configuredAiTimeout ? Number(configuredAiTimeout) : 30_000;

if (!Number.isInteger(AI_TIMEOUT_MS) || AI_TIMEOUT_MS < 1_000 || AI_TIMEOUT_MS > 120_000) {
  throw new Error('AI_TIMEOUT_MS must be an integer between 1000 and 120000');
}

try {
  const aiUrl = new URL(AI_SERVICE_URL);
  if (!['http:', 'https:'].includes(aiUrl.protocol) || aiUrl.username || aiUrl.password) {
    throw new Error();
  }
} catch {
  throw new Error('AI_SERVICE_URL must be a valid HTTP or HTTPS URL');
}

const missingAiVariables = [
  !configuredAiServiceUrl && 'AI_SERVICE_URL',
  !AI_INTERNAL_KEY && 'AI_INTERNAL_KEY',
  !configuredAiTimeout && 'AI_TIMEOUT_MS',
].filter((name): name is string => Boolean(name));
if (missingAiVariables.length > 0) {
  console.warn(`AI service configuration is incomplete; missing variables: ${missingAiVariables.join(', ')}`);
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
if (nodeEnv !== 'development' && nodeEnv !== 'production' && nodeEnv !== 'test') {
  throw new Error('NODE_ENV must be development, production, or test');
}

export const NODE_ENV = nodeEnv;
