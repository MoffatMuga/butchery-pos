import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EmailAuthService } from '../src/auth/email-auth.service';
import { hashCode } from '../src/auth/email-codes';

type Row = { id: string; userId: string; purpose: string; codeHash: string; attempts: number; expiresAt: Date; usedAt: Date | null; createdAt: Date };

function setup(user: Record<string, unknown> | null) {
  const codes: Row[] = [];
  const sent: { to: string; text: string }[] = [];
  const updates: Record<string, unknown>[] = [];
  const prisma = {
    user: {
      findUnique: async () => user,
      findUniqueOrThrow: async () => user,
      update: async (a: { data: Record<string, unknown> }) => {
        updates.push(a.data);
        return { businessId: null };
      },
    },
    emailCode: {
      findFirst: async (a: { where: { purpose: string; usedAt?: null; expiresAt?: unknown }; orderBy?: unknown }) =>
        [...codes].reverse().find((c) => c.purpose === a.where.purpose && (a.where.usedAt === undefined || c.usedAt === null) && (!a.where.expiresAt || c.expiresAt > new Date())) ?? null,
      create: async (a: { data: Omit<Row, 'id' | 'attempts' | 'usedAt' | 'createdAt'> }) => {
        const r = { id: String(codes.length), attempts: 0, usedAt: null, createdAt: new Date(), ...a.data };
        codes.push(r);
        return r;
      },
      update: async (a: { where: { id: string }; data: { attempts: { increment: number } } }) => {
        codes.find((c) => c.id === a.where.id)!.attempts += a.data.attempts.increment;
      },
      updateMany: async () => {
        codes.forEach((c) => (c.usedAt = c.usedAt ?? new Date()));
      },
    },
  };
  const mail = { send: async (to: string, _s: string, text: string) => (sent.push({ to, text }), true) };
  return { s: new EmailAuthService(prisma as never, mail as never), codes, sent, updates };
}

const owner = { id: 'u1', phone: '254712345678', active: true, role: 'OWNER', email: 'a@b.co', emailVerifiedAt: new Date(), businessId: null };

test('forgot: always ok, and emails only a confirmed owner', async () => {
  const a = setup(owner);
  assert.deepEqual(await a.s.forgot('0712345678'), { ok: true });
  assert.equal(a.sent.length, 1);
  const noEmail = setup({ ...owner, emailVerifiedAt: null });
  assert.deepEqual(await noEmail.s.forgot('0712345678'), { ok: true });
  assert.equal(noEmail.sent.length, 0);
  const cashier = setup({ ...owner, role: 'EMPLOYEE' });
  await cashier.s.forgot('0712345678');
  assert.equal(cashier.sent.length, 0);
  const nobody = setup(null);
  assert.deepEqual(await nobody.s.forgot('0700000000'), { ok: true });
  assert.equal(nobody.sent.length, 0);
});

test('reset: right code works once, wrong code is refused and counted', async () => {
  const a = setup(owner);
  await a.s.forgot('0712345678');
  const code = /(\d{6})/.exec(a.sent[0].text)![1];
  const wrong = code === '123456' ? '654321' : '123456';
  await assert.rejects(a.s.reset('0712345678', wrong, 'Goodpass123'), /wrong or has expired/);
  assert.equal(a.codes[0].attempts, 1);
  assert.deepEqual(await a.s.reset('0712345678', code, 'Goodpass123'), { ok: true });
  assert.equal(typeof a.updates[0].passwordHash, 'string');
  await assert.rejects(a.s.reset('0712345678', code, 'Goodpass123'), /wrong or has expired/);
});

test('reset: five wrong guesses lock the code even for the right one', async () => {
  const a = setup(owner);
  await a.s.forgot('0712345678');
  const code = /(\d{6})/.exec(a.sent[0].text)![1];
  const wrong = code === '123456' ? '654321' : '123456';
  for (let i = 0; i < 5; i++) await assert.rejects(a.s.reset('0712345678', wrong, 'Goodpass123'));
  await assert.rejects(a.s.reset('0712345678', code, 'Goodpass123'), /wrong or has expired/);
});

test('a second code within a minute is refused', async () => {
  const a = setup({ ...owner, emailVerifiedAt: null });
  await a.s.sendVerification('u1');
  await assert.rejects(a.s.sendVerification('u1'), /Wait a minute/);
});

test('hashes differ per person and purpose', () => {
  assert.notEqual(hashCode('a', 'RESET', '111111'), hashCode('b', 'RESET', '111111'));
  assert.notEqual(hashCode('a', 'RESET', '111111'), hashCode('a', 'VERIFY', '111111'));
});
