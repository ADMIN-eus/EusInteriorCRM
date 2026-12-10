import { PhoneVisibilityScope, User } from '@/types';

export interface PhonePermissionContext {
  isAdmin?: boolean;
  isOwner?: boolean;
  isManager?: boolean;
  canViewOtherNumbers?: boolean;
  phoneVisibility?: PhoneVisibilityScope;
}

/**
 * Resolves the effective mobile-number visibility tier for a viewer:
 * - `'all'`: Full numbers visible across all studio leads (Admin/Owner always; Manager default; customizable per member).
 * - `'assigned_only'`: Full numbers ONLY for leads assigned to viewer (or unassigned leads matching viewer's `assignedLeadTypes`).
 * - `'none'`: ALL mobile numbers masked (`+91 ••••••XXXX`) across the entire CRM, even on assigned leads.
 */
export function resolvePhoneVisibility(
  viewer?: User | null,
  perms?: PhonePermissionContext
): PhoneVisibilityScope {
  if (!viewer || viewer.id === 'guest') return 'none';

  const role = viewer.role;
  if (perms?.isAdmin || perms?.isOwner || role === 'admin' || role === 'owner') {
    return 'all';
  }

  const explicitScope = perms?.phoneVisibility ?? viewer.permissions?.phoneVisibility;
  if (explicitScope === 'all' || explicitScope === 'assigned_only' || explicitScope === 'none') {
    return explicitScope;
  }

  const explicitLegacy =
    perms?.canViewOtherNumbers !== undefined
      ? perms.canViewOtherNumbers
      : viewer.permissions?.canViewOtherNumbers;
  if (explicitLegacy === true) return 'all';
  if (explicitLegacy === false) return 'assigned_only';

  if (perms?.isManager || role === 'manager') {
    return 'all';
  }

  return 'assigned_only';
}

/**
 * Determines whether the current logged-in viewer is allowed to see the full
 * phone number of a given lead.
 */
export function canSeeFullPhone(
  lead: { assignedTo?: string | null; source?: string | null },
  viewer?: User | null,
  perms?: PhonePermissionContext
): boolean {
  const scope = resolvePhoneVisibility(viewer, perms);
  if (scope === 'all') return true;
  if (scope === 'none' || !viewer) return false;

  // 'assigned_only': check if explicitly assigned to viewer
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
