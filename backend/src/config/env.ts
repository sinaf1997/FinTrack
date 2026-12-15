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

const nodeEnv = process.env.NODE_ENV ?? 'development';
if (nodeEnv !== 'development' && nodeEnv !== 'production' && nodeEnv !== 'test') {
  throw new Error('NODE_ENV must be development, production, or test');
}

export const NODE_ENV = nodeEnv;
