import type { User, UserRole } from '../types/models';

/** Admin seul : créer / modifier / archiver un proche. */
export function canManageCareRecipients(
  user: Pick<User, 'role'> | null | undefined,
): boolean {
  return user?.role === 'admin';
}

/** Admin seul : inviter un aidant (code foyer / formulaire). */
export function canInviteCaregivers(
  user: Pick<User, 'role'> | null | undefined,
): boolean {
  return user?.role === 'admin';
}

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === 'admin';
}
