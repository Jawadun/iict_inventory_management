export const ROLES = {
  ADMIN: 'admin',
  INVENTORY_MANAGER: 'inventory_manager',
  STAFF: 'staff',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ALL_ROLES: Role[] = [ROLES.ADMIN, ROLES.INVENTORY_MANAGER, ROLES.STAFF];

export const MANAGER_ROLES: Role[] = [ROLES.ADMIN, ROLES.INVENTORY_MANAGER];
