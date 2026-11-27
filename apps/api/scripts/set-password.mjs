// Changes anyone's password from the command line. Use it to replace the demo super admin password:
//   node scripts/set-password.mjs 0700000000 "a-long-new-password"
// Needs DATABASE_URL in the environment (it is read from .env if you run it with: node --env-file=.env scripts/set-password.mjs ...)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

// Phones are stored as 2547XXXXXXXX, so 0700000000 and +254 700 000 000 both mean 254700000000
function normalizePhone(input) {
  const digits = String(input ?? '').replace(/[\s\-().]/g, '').replace(/^\+/, '');
  if (/^0[17]\d{8}$/.test(digits)) return '254' + digits.slice(1);
  if (/^[17]\d{8}$/.test(digits)) return '254' + digits;
  return digits;
}

const [rawPhone, password] = process.argv.slice(2);
const phone = normalizePhone(rawPhone);
if (!rawPhone || !password || password.length < 8) {
  console.error('Usage: node scripts/set-password.mjs <phone> "<new password, at least 8 characters>"');
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const users = await prisma.user.findMany({ where: { phone }, select: { id: true, name: true, role: true } });
  if (users.length === 0) throw new Error(`No user with phone ${phone}`);
  if (users.length > 1) throw new Error(`More than one user has phone ${phone}; change it in the database by id instead`);
  const hash = await bcrypt.hash(password, 10);
  await prisma.user.update({ where: { id: users[0].id }, data: { passwordHash: hash } });
  console.log(`Password changed for ${users[0].name} (${users[0].role}).`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
