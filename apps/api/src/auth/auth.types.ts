import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';

export interface AuthUser {
  id: string;
  name: string;
  role: Role;
  businessId: string | null;
}

/** Tenant id for the logged-in user. Super admins have none, so business-scoped endpoints reject them. */
export function requireBusinessId(user: AuthUser): string {
  if (!user.businessId) {
    throw new ForbiddenException('This action needs a business account');
  }
  return user.businessId;
}
