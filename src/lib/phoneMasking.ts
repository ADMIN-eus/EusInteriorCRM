import { User } from '@/types';

export interface PhonePermissionContext {
  isAdmin?: boolean;
  isOwner?: boolean;
  isManager?: boolean;
  canViewOtherNumbers?: boolean;
}

/**
 * Determines whether the current logged-in viewer is allowed to see the full
 * phone number of a given lead.
 *
 * Rules:
 * - Admin, Owner, Manager, or users explicitly granted `canViewOtherNumbers: true` can view all full numbers.
 * - A sales member / designer sees full numbers ONLY for leads assigned to them
 *   (and within their `assignedLeadTypes` if configured).
 * - Other sales members' leads and unassigned leads from restricted Lead Types stay masked.
 */
export function canSeeFullPhone(
  lead: { assignedTo?: string | null; source?: string | null },
  viewer?: User | null,
  perms?: PhonePermissionContext
): boolean {
  if (!viewer || viewer.id === 'guest') return false;

  const role = viewer.role;
  if (
    perms?.isAdmin ||
    perms?.isOwner ||
    perms?.isManager ||
    role === 'admin' ||
    role === 'owner' ||
    role === 'manager' ||
    perms?.canViewOtherNumbers ||
    viewer.permissions?.canViewOtherNumbers === true
  ) {
    return true;
  }

  // Sales executive / designer: check if explicitly assigned to them
  if (lead.assignedTo && lead.assignedTo === viewer.id) {
    return true;
  }

  // Unassigned leads: allow only if user has matching assignedLeadTypes configured
  const allowedTypes = viewer.permissions?.assignedLeadTypes;
  if (!lead.assignedTo && Array.isArray(allowedTypes) && allowedTypes.length > 0) {
    const src = (lead.source || '').trim().toLowerCase();
    return allowedTypes.some((t) => t.trim().toLowerCase() === src);
  }

  return false;
}

/**
 * Formats any phone string as masked `+91 ••••••XXXX` showing only the last 4 digits.
 */
export function formatMaskedPhone(phone?: string | null): string {
  if (!phone) return '+91 ••••••••••';
  const digits = String(phone).replace(/[^0-9]/g, '');
  const lastFour = digits.slice(-4);
  if (!lastFour) return '+91 ••••••••••';
  return `+91 ••••••${lastFour}`;
}

/**
 * Returns display phone and lock state based on viewer permissions.
 */
export function getVisiblePhone(
  lead: { phone?: string | null; assignedTo?: string | null; source?: string | null },
  viewer?: User | null,
  perms?: PhonePermissionContext
): { displayPhone: string; isMasked: boolean; fullPhone: string | null } {
  const rawPhone = lead.phone || '';
  const allowed = canSeeFullPhone(lead, viewer, perms);
  if (allowed) {
    return { displayPhone: rawPhone, isMasked: false, fullPhone: rawPhone };
  }
  return {
    displayPhone: formatMaskedPhone(rawPhone),
    isMasked: true,
    fullPhone: null,
  };
}
