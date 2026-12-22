import { describe, expect, it, beforeAll } from 'vitest';
import request from 'supertest';

// Set test env vars before importing app
beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/jaskron_lms';
  process.env.JWT_ACCESS_SECRET = 'test_jwt_access_secret_minimum_32_characters_long';
  process.env.REFRESH_TOKEN_PEPPER = 'test_refresh_token_pepper_minimum_32_characters';
  process.env.CSRF_SECRET = 'test_csrf_secret_minimum_32_characters_long_123';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_123';
});

describe('API Security & Negative Tests', () => {
  it('GET /health returns 200 ok', async () => {
    const { createApp } = await import('../app.js');
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated access to protected routes (401)', async () => {
    const { createApp } = await import('../app.js');
    const app = createApp();

    const meRes = await request(app).get('/api/v1/auth/me');
    expect(meRes.status).toBe(401);

    const ordersRes = await request(app).get('/api/v1/orders');
    expect(ordersRes.status).toBe(401);

    const adminRes = await request(app).get('/api/v1/admin/dashboard');
    expect(adminRes.status).toBe(401);
  });

  it('rejects Razorpay webhook with missing or tampered signature', async () => {
    const { createApp } = await import('../app.js');
    const app = createApp();

    const missingSig = await request(app)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ event: 'payment.captured' }));
    expect(missingSig.status).toBe(400);

    const badSig = await request(app)
      .post('/api/v1/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', 'tampered_signature_hex')
      .send(JSON.stringify({ event: 'payment.captured' }));
    expect(badSig.status).toBe(401);
  });

  it('rejects unknown fields on POST /api/v1/auth/register (Zod strict)', async () => {
    const { createApp } = await import('../app.js');
    const app = createApp();

    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Test User',
      email: 'test@example.com',
      phone: '9876543210',
      password: 'strongpassword123',
      role: 'admin', // mass-assignment attempt
    });
    expect(res.status).toBe(400);
    expect(res.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
