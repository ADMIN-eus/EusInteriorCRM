import { useAuthStore } from '@/store/useAuthStore';
import { resolvePhoneVisibility } from '@/lib/phoneMasking';
import { UserRole } from '@/types';

export function usePermission() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const role: UserRole = currentUser?.role || 'sales_executive';
  const perms = currentUser?.permissions || {};

  const isAdmin = role === 'admin' || role === 'owner';
  const isOwner = role === 'owner' || role === 'admin';
  const isManager = role === 'manager';
  const isSalesExecutive = role === 'sales_executive';
  const isDesigner = role === 'designer';

  // Lead Permissions with granular overrides (all logins see shared leads by default)
  const canViewAllLeads =
    perms.canViewAllLeads !== undefined ? perms.canViewAllLeads : true;
  const canCreateLeads = perms.canCreateLeads !== undefined ? perms.canCreateLeads : true;
  const canEditLeads = perms.canEditLeads !== undefined ? perms.canEditLeads : true;
  const canDeleteLead =
    !isSalesExecutive && (perms.canDeleteLeads !== undefined ? perms.canDeleteLeads : isAdmin);
  const canReassignLead =
    perms.canReassignLeads !== undefined ? perms.canReassignLeads : (isAdmin || isManager);
  const canFilterByTeam = canViewAllLeads;

  // Management & Financial Permissions (Strict: Only Admin/Owner can access Admin Panel & Team User Management)
  const canViewCompanyFinancials =
    perms.canViewFinancials !== undefined ? perms.canViewFinancials : isAdmin;
  const phoneVisibility = resolvePhoneVisibility(currentUser);
  const canViewPhoneNumbers = phoneVisibility !== 'none';
  const canViewOtherNumbers = phoneVisibility === 'all';
  const assignedLeadTypes = Array.isArray(perms.assignedLeadTypes) ? perms.assignedLeadTypes : [];
  const canViewReports =
    perms.canAccessReports !== undefined
      ? perms.canAccessReports
      : perms.canViewFinancials !== undefined
        ? perms.canViewFinancials
        : (isAdmin || isManager);
  const canManageTeam = isAdmin; // Strictly Admin & Owner only
  const canEditSettings = isAdmin;
  const canSetCompanyTargets = isAdmin;
  const canSetTeamTargets = isAdmin || isManager;
  const canConfigureSheets =
    perms.canConfigureSheets !== undefined ? perms.canConfigureSheets : isAdmin;
  const canExportData =
    !isSalesExecutive && (perms.canExportData !== undefined ? perms.canExportData : (isAdmin || isManager));
  const canImportData =
    !isSalesExecutive && (perms.canImportData !== undefined ? perms.canImportData : (isAdmin || isManager));

  // Discount / Concession Permissions
  const canApproveDiscounts =
    perms.canApproveDiscounts !== undefined
      ? perms.canApproveDiscounts
      : (isAdmin || isManager);
  const maxDiscountPercent =
    perms.maxDiscountPercent !== undefined
      ? perms.maxDiscountPercent
      : (isAdmin ? 25 : isManager ? 10 : 3);

  // Granular Module Access (Admin customizable per user)
  const canAccessDashboard =
    isAdmin || (perms.canAccessDashboard !== undefined ? perms.canAccessDashboard : !isSalesExecutive);
  const canAccessProjects =
    isAdmin || (perms.canAccessProjects !== undefined ? perms.canAccessProjects : !isSalesExecutive);
  const canAccessCalendar =
    isAdmin || (perms.canAccessCalendar !== undefined ? perms.canAccessCalendar : !isSalesExecutive);
  const canAccessFollowups =
    isAdmin || (perms.canAccessFollowups !== undefined ? perms.canAccessFollowups : !isSalesExecutive);
  const canAccessReportsModule = canViewReports;

  // Non-admin restricted check: only restricted if no access to general management modules
  const isSalesOnly =
    !isAdmin &&
    !canAccessDashboard &&
    !canAccessProjects &&
    !canAccessCalendar &&
    !canAccessFollowups &&
    !canAccessReportsModule;

  return {
    currentUser,
    role,
    isAdmin,
    isOwner,
    isManager,
    isSalesExecutive,
    isDesigner,

    // Lead permissions
    canViewAllLeads,
    canCreateLeads,
    canEditLeads,
    canReassignLead,
    canDeleteLead,
    canFilterByTeam,

    // Financial & settings permissions
    canViewCompanyFinancials,
    phoneVisibility,
    canViewPhoneNumbers,
    canViewOtherNumbers,
    assignedLeadTypes,
    canViewReports: canAccessReportsModule,
    canManageTeam,
    canEditSettings,
    canSetCompanyTargets,
    canSetTeamTargets,
    canConfigureSheets,
    canExportData,
    canImportData,

    // Quotation permissions
    canApproveDiscounts,
    maxDiscountPercent,

    // Module access checks (Non-admin members strictly cannot see Admin Panel or settings)
    isSalesOnly,
    canAccessDashboard,
    canAccessProjects,
    canAccessCalendar,
    canAccessFollowups,
    canAccessBoq: true,
    canAccessLeads: true,
    canAccessTeam: isAdmin,
    canAccessSettings: isAdmin,
    canAccessAdminPanel: isAdmin,

    // Checks if the user can view a specific lead
    canAccessLead: (assignedToId: string) => {
      if (canViewAllLeads) return true;
      return currentUser?.id === assignedToId;
    },
  };
}

