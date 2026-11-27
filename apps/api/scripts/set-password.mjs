// Changes anyone's password from the command line. Use it to replace the demo super admin password:
//   node scripts/set-password.mjs 0700000000 "a-long-new-password"
// Needs DATABASE_URL in the environment (it is read from .env if you run it with: node --env-file=.env scripts/set-password.mjs ...)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const [phone, password] = process.argv.slice(2);
if (!phone || !password || password.length < 8) {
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
