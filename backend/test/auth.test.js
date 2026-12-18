import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { authenticateToken } from '../src/middleware/auth.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('authenticateToken returns 401 when Authorization header is missing', () => {
  const req = { headers: {} };
  const res = createMockRes();
  let nextCalled = false;

  authenticateToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { error: 'Access token required' });
});

test('authenticateToken returns 403 when token is invalid', () => {
  process.env.JWT_SECRET = 'test-secret';
  const req = { headers: { authorization: 'Bearer invalid.token.value' } };
  const res = createMockRes();
  let nextCalled = false;

  authenticateToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, { error: 'Invalid or expired token' });
});

test('authenticateToken attaches decoded user and calls next for valid token', () => {
  process.env.JWT_SECRET = 'test-secret';
  const token = jwt.sign({ userId: 'user-123', email: 'test@example.com' }, process.env.JWT_SECRET);
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createMockRes();
  let nextCalled = false;

  authenticateToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.user.userId, 'user-123');
  assert.equal(req.user.email, 'test@example.com');
});

test('zod message payload validation rejects empty content', () => {
  const messageSchema = z.object({
    conversationId: z.string().min(1),
    content: z.string().trim().min(1),
  });

  const invalid = messageSchema.safeParse({ conversationId: 'conv-1', content: '   ' });
  assert.equal(invalid.success, false);

  const valid = messageSchema.safeParse({ conversationId: 'conv-1', content: 'Hello' });
  assert.equal(valid.success, true);
});
