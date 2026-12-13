import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../auth/auth.types';

/**
 * The shop's first branch. A shop that signed up before branches existed has records with no branch;
 * those belong to this one. Created here if the shop has none yet.
 */
export async function mainBranchId(prisma: PrismaService, businessId: string): Promise<string> {
  const first = await prisma.branch.findFirst({ where: { businessId }, orderBy: { createdAt: 'asc' }, select: { id: true } });
  if (first) return first.id;
  const b = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { location: true } });
  return (await prisma.branch.create({ data: { businessId, name: 'Main branch', location: b.location } })).id;
}

/**
 * Which branch a request is about.
 *  - a cashier is always their own branch (the main branch if none is set)
 *  - an owner may ask for one with `requested`; with nothing asked it is undefined, meaning all branches
 */
export async function resolveBranch(
  prisma: PrismaService,
  actor: AuthUser,
  businessId: string,
  requested?: string | null,
): Promise<string | undefined> {
  if (actor.role === Role.EMPLOYEE) {
    const me = await prisma.user.findUnique({ where: { id: actor.id }, select: { branchId: true } });
    return me?.branchId ?? (await mainBranchId(prisma, businessId));
  }
  if (!requested) return undefined;
  const ok = await prisma.branch.findFirst({ where: { id: requested, businessId }, select: { id: true } });
  if (!ok) throw new BadRequestException('Unknown branch');
  return requested;
}

/** Like resolveBranch, but a branch is required (owners must say which one). */
export async function requireBranch(prisma: PrismaService, actor: AuthUser, businessId: string, requested?: string | null): Promise<string> {
  const id = await resolveBranch(prisma, actor, businessId, requested);
  if (!id && actor.role === Role.OWNER) {
    // a shop with only one open branch has nothing to choose between
    const open = await prisma.branch.findMany({ where: { businessId, active: true }, select: { id: true }, take: 2 });
    if (open.length <= 1) return mainBranchId(prisma, businessId);
  }
  if (!id) throw new BadRequestException('Choose a branch first');
  return id;
}

/** Prisma filter for "records of this branch", counting old records with no branch as the main branch's. */
export function inBranch(branchId: string | undefined, mainId: string | null): { branchId?: string | null } | { OR: { branchId: string | null }[] } {
  if (!branchId) return {};
  if (mainId && branchId === mainId) return { OR: [{ branchId }, { branchId: null }] };
  return { branchId };
}

export function assertOwner(actor: AuthUser) {
  if (actor.role !== Role.OWNER) throw new ForbiddenException('Only the owner can do that');
}
