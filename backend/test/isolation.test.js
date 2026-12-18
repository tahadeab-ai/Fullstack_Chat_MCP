import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../src/db/prisma.js';
import { setupSocketHandlers } from '../src/socket/handlers.js';
import conversationsRouter from '../src/routes/conversations.js';

test('C1: User A cannot join User B Socket.IO room if not a participant', async () => {
  const originalFindFirst = prisma.conversationParticipant.findFirst;
  const originalFindMany = prisma.conversationParticipant.findMany;
  const originalUserUpdate = prisma.user.update;

  let connectionHandler = null;
  const mockIo = {
    use() {},
    on(event, handler) {
      if (event === 'connection') {
        connectionHandler = handler;
      }
    },
    emit() {},
  };

  prisma.user.update = async () => ({});
  prisma.conversationParticipant.findMany = async () => [];
  prisma.conversationParticipant.findFirst = async () => null;

  try {
    setupSocketHandlers(mockIo);
    assert.ok(connectionHandler, 'connection handler should be registered');

    const socketEvents = {};
    const emitted = [];
    const joinedRooms = [];

    const mockSocket = {
      user: { userId: 'user-a' },
      join(room) {
        joinedRooms.push(room);
      },
      leave() {},
      on(event, handler) {
        socketEvents[event] = handler;
      },
      emit(event, payload) {
        emitted.push({ event, payload });
      },
      to() {
        return { emit() {} };
      },
    };

    await connectionHandler(mockSocket);
    assert.ok(socketEvents['conversation:join'], 'conversation:join handler should be registered');

    await socketEvents['conversation:join']({ conversationId: 'conv-user-b' });

    assert.deepEqual(joinedRooms, []);
    assert.deepEqual(emitted, [
      { event: 'conversation:error', payload: { code: 'FORBIDDEN' } },
    ]);
  } finally {
    prisma.conversationParticipant.findFirst = originalFindFirst;
    prisma.conversationParticipant.findMany = originalFindMany;
    prisma.user.update = originalUserUpdate;
  }
});

test('C2: User A cannot add themselves to a group conversation they do not belong to', async () => {
  process.env.JWT_SECRET = 'test-secret';
  const originalFindUniqueConv = prisma.conversation.findUnique;
  const originalCreateParticipant = prisma.conversationParticipant.create;

  let createCalled = false;
  prisma.conversation.findUnique = async () => ({
    id: 'group-1',
    type: 'group',
    participants: [{ userId: 'user-b' }],
  });
  prisma.conversationParticipant.create = async () => {
    createCalled = true;
    return {};
  };

  const app = express();
  app.use(express.json());
  app.use('/api/conversations', conversationsRouter);

  const server = app.listen(0);
  const { port } = server.address();
  const token = jwt.sign({ userId: 'user-a', email: 'a@example.com' }, process.env.JWT_SECRET);

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/conversations/group-1/participants`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ userId: 'user-a' }),
    });

    assert.equal(res.status, 403);
    const body = await res.json();
    assert.deepEqual(body, { error: 'Access denied' });
    assert.equal(createCalled, false);
  } finally {
    server.close();
    prisma.conversation.findUnique = originalFindUniqueConv;
    prisma.conversationParticipant.create = originalCreateParticipant;
  }
});
