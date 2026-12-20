import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const PLACEHOLDER_SECRET = 'replace-with-a-strong-random-secret-at-least-32-chars';

function required(name, fallback) {
  const value = process.env[name] || fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  mongoUri: required('MONGODB_URI', 'mongodb://localhost:27017/prepmate'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  trustProxy:
    process.env.TRUST_PROXY !== undefined
      ? process.env.TRUST_PROXY === 'true'
        ? 1
        : Number(process.env.TRUST_PROXY) || false
      : process.env.NODE_ENV === 'production'
        ? 1
        : false,
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  judge0: {
    apiUrl: (process.env.JUDGE0_API_URL || 'https://ce.judge0.com').replace(/\/+$/, ''),
    apiKey: process.env.JUDGE0_API_KEY || '',
    apiHost: process.env.JUDGE0_API_HOST || '',
    authToken: process.env.JUDGE0_AUTH_TOKEN || '',
    timeoutMs: Number(process.env.JUDGE0_TIMEOUT_MS || 20000),
    cppLanguageId: Number(process.env.JUDGE0_CPP_ID || 105),
    javaLanguageId: Number(process.env.JUDGE0_JAVA_ID || 91),
    pythonLanguageId: Number(process.env.JUDGE0_PYTHON_ID || 100),
  },
};

export function validateConfig() {
  if (config.jwtSecret === PLACEHOLDER_SECRET || config.jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET must be set in server/.env to a strong random value of at least 32 characters. ' +
        'Generate one locally, e.g.: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"',
    );
  }
}
