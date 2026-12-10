// Quick checks for the sign-in helper and the profile-picture rules
import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthService } from '../src/auth/auth.service';

function svc(user: { active: boolean } | null) {
  const updates: unknown[] = [];
  const prisma = {
    user: {
      findUnique: async () => user,
      update: async (a: unknown) => {
        updates.push(a);
        return {};
      },
    },
  };
  return { s: new AuthService(prisma as never, {} as never, {} as never), updates };
}

test('check-phone: only active accounts exist', async () => {
  assert.deepEqual(await svc({ active: true }).s.checkAccount('0712345678'), { exists: true });
  assert.deepEqual(await svc({ active: false }).s.checkAccount('0712345678'), { exists: false });
  assert.deepEqual(await svc(null).s.checkAccount('0712345678'), { exists: false });
  assert.deepEqual(await svc({ active: true }).s.checkAccount('abc'), { exists: false });
});

test('avatar: only small jpeg/png/webp data URLs', async () => {
  const { s, updates } = svc(null);
  await s.setAvatar('u1', 'data:image/jpeg;base64,AAAA');
  assert.equal(updates.length, 1);
  await assert.rejects(s.setAvatar('u1', 'data:text/html;base64,AAAA'));
  await assert.rejects(s.setAvatar('u1', 'https://evil.example/x.png'));
  await assert.rejects(s.setAvatar('u1', 'data:image/png;base64,' + 'A'.repeat(70_001)));
  await s.setAvatar('u1', null);
  assert.equal(updates.length, 2);
});
