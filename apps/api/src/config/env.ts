import './load-env.js';
import { z } from 'zod';

// The placeholders in .env.example are long enough to pass a length check, so refuse them by name.
const secret = (name: string) =>
  z
    .string()
    .min(32, `${name} must be at least 32 characters (256-bit)`)
    .refine((v) => !v.startsWith('replace_with_'), `${name} is still the example placeholder`);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  API_URL: z.string().url().default('http://localhost:4000'),
  // Number of proxies (load balancer, CDN) in front of the API. Rate limits need the real client IP.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  COOKIE_DOMAIN: z.string().min(1).default('localhost'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
  REFRESH_TOKEN_PEPPER: secret('REFRESH_TOKEN_PEPPER'),
  CSRF_SECRET: secret('CSRF_SECRET'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  // Works with any provider (Amazon SES, Resend, ...) and with Mailpit locally.
  SMTP_URL: z
    .string()
    .regex(/^smtps?:\/\//, 'SMTP_URL must start with smtp:// or smtps://')
    .or(z.literal(''))
    .default(''),
  EMAIL_FROM: z.string().min(3).default('JASKRON Learn <no-reply@example.test>'),
  // Staging and production always require it.
  REQUIRE_ADMIN_2FA: z.enum(['true', 'false']).default('false'),
}).superRefine((values, ctx) => {
  if (!['staging', 'production'].includes(values.NODE_ENV)) return;
  if (!values.SMTP_URL) {
    ctx.addIssue({ code: 'custom', path: ['SMTP_URL'], message: 'SMTP_URL is required' });
  }
  if (values.EMAIL_FROM.includes('example.test')) {
    ctx.addIssue({ code: 'custom', path: ['EMAIL_FROM'], message: 'EMAIL_FROM is required' });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

/** Staging and production: HTTPS, Secure cookies and encrypted SMTP are mandatory. */
export const isDeployed = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';

/** Whether administrators must use an authenticator app before they can do anything. */
export const adminTwoFactorRequired = isDeployed || env.REQUIRE_ADMIN_2FA === 'true';
