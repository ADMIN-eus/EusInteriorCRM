import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { usePermission } from '@/hooks/usePermission';

interface ProtectedRouteProps {
  children: React.ReactNode;
  moduleName?:
    | 'dashboard'
    | 'leads'
    | 'quotations'
    | 'followups'
    | 'calendar'
    | 'projects'
    | 'team'
    | 'reports'
    | 'lead-analytics'
    | 'settings'
    | 'audit-logs';
}

export function ProtectedRoute({ children, moduleName }: ProtectedRouteProps) {
  const { isAuthenticated, currentUser } = useAuthStore();
  const {
    isAdmin,
    isSalesOnly,
    canAccessDashboard,
    canAccessProjects,
    canAccessCalendar,
    canAccessFollowups,
    canViewReports,
  } = usePermission();
  const location = useLocation();

  if (!isAuthenticated || !currentUser || currentUser.id === 'guest') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Admin Panels: Team Management, Settings, System Audit Logs & Lead Analytics (Strictly Admin / Owner Only)
  if ((moduleName === 'team' || moduleName === 'settings' || moduleName === 'audit-logs' || moduleName === 'lead-analytics') && !isAdmin) {
    return <Navigate to="/leads" replace />;
  }

  // Module granular guards based on Admin permissions
  if (moduleName === 'dashboard' && !canAccessDashboard) {
    return <Navigate to="/leads" replace />;
  }

  if (moduleName === 'projects' && !canAccessProjects) {
    return <Navigate to="/leads" replace />;
  }

  if (moduleName === 'calendar' && !canAccessCalendar) {
    return <Navigate to="/leads" replace />;
  }

  if (moduleName === 'followups' && !canAccessFollowups) {
    return <Navigate to="/leads" replace />;
  }

  if (moduleName === 'reports' && !canViewReports) {
    return <Navigate to="/leads" replace />;
  }

  // Sales-only restricted users
  if (isSalesOnly) {
    const isAllowed =
      moduleName === 'leads' ||
      moduleName === 'quotations' ||
      location.pathname.startsWith('/leads') ||
      location.pathname.startsWith('/quotations');

    if (!isAllowed) {
      return <Navigate to="/leads" replace />;
    }
  }

  return <>{children}</>;
}

