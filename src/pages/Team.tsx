import React, { useState, useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { useLeadStore } from '@/store/useLeadStore';
import { usePermission } from '@/hooks/usePermission';
import { formatINR } from '@/lib/utils';
import { useUiStore } from '@/store/useUiStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { User, UserRole, UserPermissions, PhoneVisibilityScope } from '@/types';
import { resolvePhoneVisibility } from '@/lib/phoneMasking';
import { SATYAM_SIGNATURE_DATA_URI } from '@/assets/satyamSignature';
import {
  Users,
  Shield,
  ShieldCheck,
  UserCheck,
  TrendingUp,
  Target,
  Award,
  Plus,
  Phone,
  Mail,
  Lock,
  Unlock,
  KeyRound,
  Sliders,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Trash2,
  Edit3,
  LogIn,
  Eye,
  EyeOff,
  Percent,
  FileSpreadsheet,
  Download,
  DollarSign,
  X,
  Search,
  Check,
  Sparkles,
  RotateCcw,
  LayoutDashboard,
  CalendarCheck,
  Calendar,
  Briefcase,
  BarChart3,
  UserCog,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';

const LEAD_TYPE_OPTIONS = [
  'Meta Ads',
  'BuyOut/Third-Party',
  'Google Ads',
  'Instagram',
  'Facebook Ads',
  'Google',
  'Website',
  'Channel Partner',
  'Broker / Consultant',
  'Reference',
  'Personal reference',
  'Walk-in',
  'Architect Partner',
  'Direct Inbound',
  '99acres/Housing',
];

// Default role permissions templates
const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, UserPermissions> = {
  admin: {
    canViewAllLeads: true,
    canCreateLeads: true,
    canEditLeads: true,
    canDeleteLeads: true,
    canReassignLeads: true,
    canApproveDiscounts: true,
    maxDiscountPercent: 25,
    canManageTeam: true,
    canConfigureSheets: true,
    canExportData: true,
    canImportData: true,
    canViewFinancials: true,
    canViewOtherNumbers: true,
    phoneVisibility: 'all',
    assignedLeadTypes: [],
    canAccessDashboard: true,
    canAccessProjects: true,
    canAccessCalendar: true,
    canAccessFollowups: true,
    canAccessReports: true,
  },
  owner: {
    canViewAllLeads: true,
    canCreateLeads: true,
    canEditLeads: true,
    canDeleteLeads: true,
    canReassignLeads: true,
    canApproveDiscounts: true,
    maxDiscountPercent: 25,
    canManageTeam: true,
    canConfigureSheets: true,
    canExportData: true,
    canImportData: true,
    canViewFinancials: true,
    canViewOtherNumbers: true,
    phoneVisibility: 'all',
    assignedLeadTypes: [],
    canAccessDashboard: true,
    canAccessProjects: true,
    canAccessCalendar: true,
    canAccessFollowups: true,
    canAccessReports: true,
  },
  manager: {
    canViewAllLeads: true,
    canCreateLeads: true,
    canEditLeads: true,
    canDeleteLeads: false,
    canReassignLeads: true,
    canApproveDiscounts: true,
    maxDiscountPercent: 10,
    canManageTeam: false,
    canConfigureSheets: false,
    canExportData: true,
    canImportData: false,
    canViewFinancials: true,
    canViewOtherNumbers: true,
    phoneVisibility: 'all',
    assignedLeadTypes: [],
    canAccessDashboard: true,
    canAccessProjects: true,
    canAccessCalendar: true,
    canAccessFollowups: true,
    canAccessReports: true,
  },
  sales_executive: {
    canViewAllLeads: true, // shared pipeline visibility across logins
    canCreateLeads: true,
    canEditLeads: true,
    canDeleteLeads: false,
    canReassignLeads: false,
    canApproveDiscounts: true,
    maxDiscountPercent: 3,
    canManageTeam: false,
    canConfigureSheets: false,
    canExportData: false,
    canImportData: false,
    canViewFinancials: false,
    canViewOtherNumbers: false, // Other sales members' lead phone numbers are masked (+91 ••••••XXXX)
    phoneVisibility: 'assigned_only',
    assignedLeadTypes: [],
    canAccessDashboard: false,
    canAccessProjects: false,
    canAccessCalendar: false,
    canAccessFollowups: false,
    canAccessReports: false,
  },
  designer: {
    canViewAllLeads: true,
    canCreateLeads: false,
    canEditLeads: true,
    canDeleteLeads: false,
    canReassignLeads: false,
    canApproveDiscounts: false,
    maxDiscountPercent: 0,
    canManageTeam: false,
    canConfigureSheets: false,
    canExportData: false,
    canImportData: false,
    canViewFinancials: false,
    canViewOtherNumbers: false,
    phoneVisibility: 'assigned_only',
    assignedLeadTypes: [],
    canAccessDashboard: false,
    canAccessProjects: true,
    canAccessCalendar: true,
    canAccessFollowups: false,
    canAccessReports: false,
  },
};

const PHONE_VISIBILITY_META: ReadonlyArray<{
  value: PhoneVisibilityScope;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  {
    value: 'all',
    label: 'All Numbers',
    shortLabel: 'All #s',
    hint: 'Sees full +91 mobile numbers across every lead',
  },
  {
    value: 'assigned_only',
    label: 'Assigned Only',
    shortLabel: 'Assigned',
    hint: 'Full numbers for assigned leads only; others masked',
  },
  {
    value: 'none',
    label: 'Hide All',
    shortLabel: 'Hidden',
    hint: 'All lead numbers masked (+91 ••••••XXXX); Call/WA locked',
  },
];

function PhoneVisibilitySelector({
  value,
  disabled,
  compact,
  onChange,
}: {
  value: PhoneVisibilityScope;
  disabled?: boolean;
  compact?: boolean;
  onChange: (next: PhoneVisibilityScope) => void;
}) {
  if (disabled) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
        <Unlock className="w-3 h-3" />
        Admin (Always Full #s)
      </span>
    );
  }

  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 gap-0.5">
      {PHONE_VISIBILITY_META.map((opt) => {
        const active = value === opt.value;
        const activeClass =
          opt.value === 'all'
            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 font-semibold'
            : opt.value === 'assigned_only'
              ? 'bg-amber-500/15 text-amber-400 border-amber-500/40 font-semibold'
              : 'bg-status-rust/15 text-status-rust border-status-rust/40 font-semibold';
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.hint}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1 rounded-md border transition-colors whitespace-nowrap ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
            } ${
              active
                ? activeClass
                : 'border-transparent text-muted-text hover:text-ink hover:bg-surface-subtle'
            }`}
          >
            {opt.value === 'all' ? (
              <Eye className="w-3 h-3" />
            ) : opt.value === 'assigned_only' ? (
              <UserCheck className="w-3 h-3" />
            ) : (
              <EyeOff className="w-3 h-3" />
            )}
            <span>{compact ? opt.shortLabel : opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function MemberAvatar({
  name,
  avatar,
  className = 'w-9 h-9',
}: {
  name: string;
  avatar?: string;
  className?: string;
}) {
  const isImageUrl = Boolean(avatar && /^(https?:\/\/|data:image\/|\/)/i.test(avatar));
  const initials =
    avatar && !isImageUrl && avatar.trim().length <= 3
      ? avatar.trim().toUpperCase()
      : name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('') || name.slice(0, 2).toUpperCase();

  if (isImageUrl && avatar) {
    return (
      <img
        src={avatar}
        alt={name}
        className={`${className} rounded-full object-cover border border-gold/30 shadow-sm shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${className} rounded-full bg-gradient-to-br from-gold/25 to-bronze/15 border border-gold/40 flex items-center justify-center text-xs font-serif font-bold text-ink shrink-0`}
    >
      {initials}
    </div>
  );
}

export function Team() {
  const {
    users,
    currentUser,
    setCurrentUser,
    addUser,
    updateUser,
    deleteUser,
    toggleUserStatus,
    updateUserPermissions,
    resetUsers,
  } = useAuthStore();
  const { leads, bulkAssignLeads } = useLeadStore();
  const { isOwner, isAdmin, isManager, canManageTeam } = usePermission();
  const currency = useUiStore((s) => s.currency);

  const [routeLeadType, setRouteLeadType] = useState<string>('Meta Ads');
  const [routeMemberId, setRouteMemberId] = useState<string>('');
  const [routeIncludeAssigned, setRouteIncludeAssigned] = useState<boolean>(true);

  // Non-admin members are strictly blocked from seeing or accessing the Admin Panel
  if (!isAdmin) {
    return <Navigate to="/leads" replace />;
  }

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Modals state
  const [showAddMember, setShowAddMember] = useState(false);
  const [managingMember, setManagingMember] = useState<User | null>(null);

  // New Member Form State
  const [formName, setFormName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('+91 98');
  const [formTitle, setFormTitle] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('sales_executive');
  const [formTarget, setFormTarget] = useState(5000000); // 50 Lakhs default
  const [formPassword, setFormPassword] = useState('eus123');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formRequireOtp, setFormRequireOtp] = useState(true);
  const [formPermissions, setFormPermissions] = useState<UserPermissions>(
    DEFAULT_ROLE_PERMISSIONS.sales_executive
  );

  // Edit Member Form State
  const [editUsername, setEditUsername] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('sales_executive');
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active');
  const [editTitle, setEditTitle] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editTarget, setEditTarget] = useState(5000000);
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editRequireOtp, setEditRequireOtp] = useState(true);
  const [editPermissions, setEditPermissions] = useState<UserPermissions>(
    DEFAULT_ROLE_PERMISSIONS.sales_executive
  );

  // Handle opening manage modal
  const openManageAccess = (user: User) => {
    setManagingMember(user);
    setEditUsername(user.username || user.email.split('@')[0] || '');
    setEditRole(user.role);
    setEditStatus(user.status || 'active');
    setEditTitle(user.title);
    setEditPhone(user.phone || '');
    setEditEmail(user.email);
    setEditTarget(user.target || 5000000);
    setEditPassword(user.password || 'eus123');
    setEditRequireOtp(user.requireOtp !== false);

    // Merge default role permissions with user's specific permissions
    const base = DEFAULT_ROLE_PERMISSIONS[user.role] || DEFAULT_ROLE_PERMISSIONS.sales_executive;
    setEditPermissions({
      ...base,
      ...(user.permissions || {}),
      phoneVisibility: resolvePhoneVisibility(user),
    });
  };

  // When changing role in Add Member, auto-update permissions template
  const handleFormRoleChange = (newRole: UserRole) => {
    setFormRole(newRole);
    setFormPermissions(DEFAULT_ROLE_PERMISSIONS[newRole]);
    if (newRole === 'owner') {
      if (!formTitle) setFormTitle('Studio Founder & Owner');
      setFormTarget(30000000);
    } else if (newRole === 'admin') {
      if (!formTitle) setFormTitle('Studio Admin & Operations Principal');
      setFormTarget(20000000);
    } else if (newRole === 'manager') {
      if (!formTitle) setFormTitle('Studio Manager & Operations');
      setFormTarget(10000000);
    } else if (newRole === 'sales_executive') {
      if (!formTitle) setFormTitle('Lead Business Development Consultant');
      setFormTarget(5000000);
    } else if (newRole === 'designer') {
      if (!formTitle) setFormTitle('Senior Interior Architect / Designer');
      setFormTarget(3000000);
    }
  };

  // Add Member Submit
  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim()) {
      toast.error('Please enter name and work email');
      return;
    }

    const newUser = addUser({
      name: formName.trim(),
      username: formUsername.trim() || formEmail.split('@')[0],
      email: formEmail.trim(),
      phone: formPhone.trim(),
      title: formTitle.trim() || 'Business Development Consultant',
      role: formRole,
      target: formTarget,
      achieved: 0,
      status: 'active',
      joinedAt: new Date().toISOString().split('T')[0],
      permissions: formPermissions,
      password: formPassword.trim() || 'eus123',
      requireOtp: formRequireOtp,
    });

    toast.success(`Team Member Added Successfully!`, {
      description: `${newUser.name} registered. Username: @${newUser.username || newUser.email.split('@')[0]}, Password set, OTP Verification ${formRequireOtp ? 'Enforced' : 'Optional'}.`,
    });

    // Reset and close
    setShowAddMember(false);
    setFormName('');
    setFormUsername('');
    setFormEmail('');
    setFormPhone('+91 98');
    setFormTitle('');
    setFormPassword('eus123');
    setFormRequireOtp(true);
    setFormRole('sales_executive');
    setFormTarget(5000000);
    setFormPermissions(DEFAULT_ROLE_PERMISSIONS.sales_executive);
  };

  // Save Edit Member
  const handleSaveMemberAccess = () => {
    if (!managingMember) return;

    updateUser(managingMember.id, {
      username: editUsername.trim() || undefined,
      role: editRole,
      status: editStatus,
      title: editTitle,
      phone: editPhone,
      email: editEmail,
      target: editTarget,
      permissions: editPermissions,
      password: editPassword.trim() || managingMember.password || 'eus123',
      requireOtp: editRequireOtp,
    });

    toast.success(`Access & Credentials Updated`, {
      description: `Settings saved for ${managingMember.name}. Username: @${editUsername.trim() || managingMember.email.split('@')[0]}, Password & Access Permissions updated.`,
    });

    setManagingMember(null);
  };

  // Delete Member Handler
  const handleDeleteMember = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;

    if (target.role === 'admin' || target.role === 'owner') {
      toast.error('Primary Admin cannot be removed.');
      return;
    }

    if (confirm(`Are you sure you want to remove ${target.name} from studio CRM?`)) {
      const ok = deleteUser(userId);
      if (ok) {
        toast.success(`Team member ${target.name} removed.`);
        setManagingMember(null);
      } else {
        toast.error('Cannot remove member.');
      }
    }
  };

  // Studio aggregate statistics
  const totalTarget = useMemo(() => users.reduce((sum, u) => sum + (u.target || 0), 0), [users]);
  const totalAchieved = useMemo(() => users.reduce((sum, u) => sum + (u.achieved || 0), 0), [users]);
  const activeUsersCount = useMemo(() => users.filter((u) => u.status !== 'inactive').length, [users]);

  // Filtered users list
  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const matchesQuery =
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.phone && user.phone.includes(searchQuery));

      if (!matchesQuery) return false;

      if (roleFilter === 'all') return true;
      if (roleFilter === 'leadership') return user.role === 'admin' || user.role === 'owner' || user.role === 'manager';
      if (roleFilter === 'bd') return user.role === 'sales_executive';
      if (roleFilter === 'designer') return user.role === 'designer';
      if (roleFilter === 'active') return user.status !== 'inactive';
      if (roleFilter === 'inactive') return user.status === 'inactive';
      return user.role === roleFilter;
    });
  }, [users, searchQuery, roleFilter]);

  if (!canManageTeam && !isAdmin && !isOwner && !isManager) {
    return (
      <div className="p-12 text-center text-muted-text">
        <Shield className="w-12 h-12 mx-auto text-gold/40 mb-3" />
        <h2 className="font-serif text-2xl text-ink">Access Restricted</h2>
        <p className="text-xs mt-1">
          Only Studio Administrators and Managers have access to manage team members and permissions.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto select-none">
      {/* 1. Header & Studio Governance Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border/80 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              Studio Team & Access Governance
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-mono tracking-wider font-semibold bg-gold/15 text-gold border border-gold/30">
              RBAC v2.4
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-text mt-1">
            Manage real-life Pune studio team members, configure granular CRM permissions, and track individual sales quotas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (confirm('Reset team roster to default (AP Singh - Owner, Rahul Upadhyay - Admin, Yogita - Manager, Satyam Raj, Anubhav, Vinita)?')) {
                resetUsers();
                toast.success('Roster reset to default studio seed team.');
              }
            }}
            className="text-xs text-muted-text hover:text-ink"
            title="Reset to default team roster"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Reset Roster
          </Button>

          <Button
            variant="bronze-glow"
            size="sm"
            onClick={() => {
              handleFormRoleChange('sales_executive');
              setShowAddMember(true);
            }}
            className="text-xs shadow-gold-sm"
          >
            <Plus className="w-4 h-4 mr-1.5 stroke-[2.5]" />
            Add Team Member
          </Button>
        </div>
      </div>

      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Members */}
        <div className="card-luxe p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[11px] font-mono uppercase tracking-wider">Studio Team Size</span>
            <Users className="w-4 h-4 text-gold" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-ink">{users.length}</span>
            <span className="text-xs text-status-sage font-medium">({activeUsersCount} Active)</span>
          </div>
          <p className="text-[11px] text-muted-text">
            Admin, Manager & Business Development
          </p>
        </div>

        {/* Quota Pipeline */}
        <div className="card-luxe p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[11px] font-mono uppercase tracking-wider">Combined Quota</span>
            <Target className="w-4 h-4 text-bronze" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-ink">
              {formatINR(totalTarget, true, currency)}
            </span>
            <span className="text-xs text-gold font-mono">
              {Math.round((totalAchieved / (totalTarget || 1)) * 100)}%
            </span>
          </div>
          <div className="w-full bg-border/60 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-gold h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.round((totalAchieved / (totalTarget || 1)) * 100))}%` }}
            />
          </div>
        </div>

        {/* Studio Realization */}
        <div className="card-luxe p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[11px] font-mono uppercase tracking-wider">Achieved Revenue</span>
            <TrendingUp className="w-4 h-4 text-status-sage" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-status-sage">
              {formatINR(totalAchieved, true, currency)}
            </span>
          </div>
          <p className="text-[11px] text-muted-text">
            Confirmed booking tokens & delivery stages
          </p>
        </div>

        {/* Access Control Status */}
        <div className="card-luxe p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[11px] font-mono uppercase tracking-wider">Permissions Engine</span>
            <Shield className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-lg font-bold text-ink">Granular Access</span>
            <span className="w-2 h-2 rounded-full bg-status-sage animate-pulse" />
          </div>
          <p className="text-[11px] text-muted-text">
            Custom discount caps & lead visibility active
          </p>
        </div>
      </div>

      {/* 2b. Admin Lead-Type Routing & Privacy Console */}
      <div className="card-luxe p-4 sm:p-5 border border-gold/30 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
              <Shield className="w-4 h-4 text-gold" />
              <span>Lead Type Routing &amp; Sales Phone Privacy Control</span>
            </h3>
            <p className="text-xs text-muted-text">
              Assign separate channels like <strong>Meta Ads</strong> or <strong>BuyOut/Third-Party</strong> to specific sales members. Non-assigned sales members only see masked numbers (<code>+91 ••••••XXXX</code>).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <select
            value={routeLeadType}
            onChange={(e) => setRouteLeadType(e.target.value)}
            className="h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink font-medium focus:border-gold focus:outline-none"
          >
            {LEAD_TYPE_OPTIONS.map((src) => (
              <option key={src} value={src}>
                Lead Type: {src}
              </option>
            ))}
          </select>

          <span className="text-xs text-muted-text font-mono">&rarr;</span>

          <select
            value={routeMemberId}
            onChange={(e) => setRouteMemberId(e.target.value)}
            className="h-9 rounded-input border border-border bg-surface px-3 text-xs text-ink font-medium focus:border-gold focus:outline-none"
          >
            <option value="">Select Sales Member...</option>
            {users.filter((u) => u.status !== 'inactive').map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role.replace('_', ' ')})
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-xs text-muted-text cursor-pointer select-none px-2">
            <input
              type="checkbox"
              checked={routeIncludeAssigned}
              onChange={(e) => setRouteIncludeAssigned(e.target.checked)}
              className="rounded border-border text-gold focus:ring-gold"
            />
            <span>Include already-assigned leads of this type</span>
          </label>

          <Button
            type="button"
            variant="bronze-glow"
            size="sm"
            onClick={() => {
              const targetUser = users.find((u) => u.id === routeMemberId);
              if (!targetUser) {
                toast.error('Please select a Sales Member to route leads to.');
                return;
              }
              const matchingLeads = leads.filter(
                (l) =>
                  (l.source || '').trim().toLowerCase() === routeLeadType.toLowerCase() &&
                  (routeIncludeAssigned || !l.assignedTo)
              );
              const existingTypes = targetUser.permissions?.assignedLeadTypes || [];
              const mergedTypes = Array.from(new Set([...existingTypes, routeLeadType]));
              updateUserPermissions(targetUser.id, { assignedLeadTypes: mergedTypes });

              const count = bulkAssignLeads(
                matchingLeads.map((l) => l.id),
                targetUser.id,
                currentUser.name,
                targetUser.name
              );

              toast.success(`Routed "${routeLeadType}" → ${targetUser.name}!`, {
                description:
                  count > 0
                    ? `Assigned ${count} existing "${routeLeadType}" leads and configured future auto-routing.`
                    : `Auto-routing configured for future "${routeLeadType}" leads.`,
              });
            }}
            className="text-xs btn-gold-luxe font-bold ml-auto"
          >
            Assign Lead Type &amp; Route ({leads.filter((l) => (l.source || '').toLowerCase() === routeLeadType.toLowerCase() && (routeIncludeAssigned || !l.assignedTo)).length})
          </Button>
        </div>
      </div>

      {/* 2c. Admin Mobile Number Visibility Control Matrix */}
      <div className="card-luxe p-4 sm:p-5 border border-emerald-500/25 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-serif font-bold text-base text-ink flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400" />
              <span>Lead Mobile Number Access Manager (Admin Control)</span>
            </h3>
            <p className="text-xs text-muted-text">
              Choose who can see full client mobile numbers across the CRM: <strong>All #s</strong> (full visibility), <strong>Assigned</strong> (own leads &amp; assigned Lead Types only), or <strong>Hidden</strong> (all numbers masked as <code>+91 ••••••XXXX</code>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono shrink-0">
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {users.filter((u) => resolvePhoneVisibility(u) === 'all').length} Full
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
              {users.filter((u) => resolvePhoneVisibility(u) === 'assigned_only').length} Assigned
            </span>
            <span className="px-2 py-0.5 rounded-full bg-status-rust/15 text-status-rust border border-status-rust/30">
              {users.filter((u) => resolvePhoneVisibility(u) === 'none').length} Hidden
            </span>
          </div>
        </div>

        <div className="divide-y divide-border/60 rounded-xl border border-border bg-surface-subtle/50 overflow-hidden">
          {users.map((member) => {
            const memberPhoneScope = resolvePhoneVisibility(member);
            const isProtectedAdmin = member.role === 'admin' || member.role === 'owner';
            return (
              <div
                key={`phone-access-${member.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-surface/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MemberAvatar name={member.name} avatar={member.avatar} className="w-8 h-8" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-ink truncate">{member.name}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-surface border border-border text-muted-text uppercase font-mono">
                        {member.role.replace('_', ' ')}
                      </span>
                      {member.status === 'inactive' && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-status-rust/15 text-status-rust font-mono">
                          Suspended
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-text truncate">
                      {member.title}
                      {Array.isArray(member.permissions?.assignedLeadTypes) &&
                        member.permissions.assignedLeadTypes.length > 0 &&
                        ` · Types: ${member.permissions.assignedLeadTypes.join(', ')}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0">
                  <PhoneVisibilitySelector
                    value={memberPhoneScope}
                    disabled={isProtectedAdmin}
                    compact
                    onChange={(nextScope) => {
                      updateUserPermissions(member.id, {
                        phoneVisibility: nextScope,
                        canViewOtherNumbers: nextScope === 'all',
                      });
                      const desc =
                        nextScope === 'all'
                          ? `${member.name} can now view full mobile numbers for all leads.`
                          : nextScope === 'assigned_only'
                            ? `${member.name} can view full mobile numbers for assigned leads & Lead Types only.`
                            : `All lead mobile numbers are now masked (+91 ••••••XXXX) for ${member.name}.`;
                      toast.success(`Mobile Number Access Updated`, { description: desc });
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Search and Role Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'all', label: 'All Members', count: users.length },
            { id: 'leadership', label: 'Leadership', count: users.filter((u) => u.role === 'admin' || u.role === 'owner' || u.role === 'manager').length },
            { id: 'bd', label: 'Business Dev', count: users.filter((u) => u.role === 'sales_executive').length },
            { id: 'active', label: 'Active', count: activeUsersCount },
            { id: 'inactive', label: 'Suspended', count: users.length - activeUsersCount },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setRoleFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${roleFilter === tab.id
                ? 'bg-gold/15 text-gold border border-gold/40 shadow-sm'
                : 'bg-surface border border-border/80 text-muted-text hover:text-ink hover:bg-surface-subtle'
                }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-border/40 font-mono">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search name, phone, role..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-surface border border-border rounded-input text-xs text-ink placeholder:text-muted-text focus:outline-none focus:ring-1 focus:ring-gold transition-luxury"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-text hover:text-ink"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 4. Team Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredUsers.map((member) => {
          const memberLeads = leads.filter((l) => l.assignedTo === member.id);
          const closedWon = memberLeads.filter(
            (l) => l.stage === 'booking_token' || l.phase === 'delivery'
          ).length;
          const closedTotal = memberLeads.filter(
            (l) => l.stage === 'booking_token' || l.phase === 'delivery' || l.stage === 'lost'
          ).length;
          const conversionRate = closedTotal > 0 ? Math.round((closedWon / closedTotal) * 100) : 42;
          const quotaPercent = Math.round((member.achieved / (member.target || 1)) * 100);
          const isCurrentUser = member.id === currentUser.id;
          const isInactive = member.status === 'inactive';

          // Effective permissions
          const perms = {
            ...(DEFAULT_ROLE_PERMISSIONS[member.role] || DEFAULT_ROLE_PERMISSIONS.sales_executive),
            ...(member.permissions || {}),
          };

          return (
            <div
              key={member.id}
              className={`card-luxe p-5 space-y-4 hover:border-gold/50 transition-all flex flex-col justify-between relative group ${isInactive ? 'opacity-70 bg-surface/60' : ''
                } ${isCurrentUser ? 'ring-1 ring-gold/40' : ''}`}
            >
              <div>
                {/* Top Member Card Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <MemberAvatar name={member.name} avatar={member.avatar} className="w-12 h-12" />
                      <span
                        className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-surface ${isInactive ? 'bg-status-rust' : 'bg-status-sage'
                          }`}
                        title={isInactive ? 'Account Suspended' : 'Account Active'}
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-serif font-bold text-base text-ink">{member.name}</h3>
                        {isCurrentUser && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-gold/20 text-gold border border-gold/40 font-mono font-bold">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-muted-text">
                        <span className="text-gold font-semibold">@{member.username || member.email.split('@')[0]}</span>
                        <span>•</span>
                        <span className="line-clamp-1">{member.title}</span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`text-[9px] uppercase font-mono px-2 py-0.5 rounded-full border font-bold ${member.role === 'owner'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                            : member.role === 'admin'
                              ? 'bg-gold/15 text-gold border-gold/40'
                              : member.role === 'manager'
                                ? 'bg-status-slate/15 text-status-slate border-status-slate/30'
                                : member.role === 'sales_executive'
                                  ? 'bg-status-sage/15 text-status-sage border-status-sage/30'
                                  : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
                            }`}
                        >
                          {member.role === 'owner'
                            ? 'Studio Owner'
                            : member.role === 'admin'
                              ? 'Studio Admin'
                              : member.role === 'sales_executive'
                                ? 'Business Development'
                                : member.role.replace('_', ' ')}
                        </span>

                        {isInactive && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-status-rust/15 text-status-rust border border-status-rust/30 font-mono">
                            Suspended
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quota Progress */}
                <div className="mt-4 pt-3 border-t border-border/60 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-text">Monthly Target:</span>
                    <span className="font-serif font-bold text-ink tabular-nums">
                      {formatINR(member.achieved, true, currency)} / {formatINR(member.target, true, currency)}
                    </span>
                  </div>

                  <div className="w-full bg-border/60 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${quotaPercent >= 100
                        ? 'bg-status-sage'
                        : quotaPercent >= 50
                          ? 'bg-gold'
                          : 'bg-bronze'
                        }`}
                      style={{ width: `${Math.min(100, quotaPercent)}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-muted-text/80 font-mono">
                    <span>Pune Studio Quota</span>
                    <span className="font-bold text-ink">{quotaPercent}% achieved</span>
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/60 text-center text-xs">
                  <div className="p-2 rounded bg-surface-subtle border border-border/40">
                    <span className="font-serif font-bold text-base text-ink block">
                      {memberLeads.length}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-muted-text">
                      Assigned Leads
                    </span>
                  </div>
                  <div className="p-2 rounded bg-surface-subtle border border-border/40">
                    <span className="font-serif font-bold text-base text-status-sage block">
                      {conversionRate}%
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-muted-text">
                      Win Rate
                    </span>
                  </div>
                  <div className="p-2 rounded bg-surface-subtle border border-border/40">
                    <span className="font-serif font-bold text-base text-gold block">
                      {perms.maxDiscountPercent}%
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-muted-text">
                      Max Discount
                    </span>
                  </div>
                </div>

                {/* Granular Permissions Badges */}
                <div className="pt-3 border-t border-border/60 space-y-1.5">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-muted-text font-semibold block">
                    Access Privileges:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded border flex items-center gap-1 ${perms.canViewAllLeads
                        ? 'bg-surface-subtle text-ink border-border'
                        : 'bg-surface text-muted-text border-border/60'
                        }`}
                    >
                      <Eye className="w-2.5 h-2.5" />
                      {perms.canViewAllLeads ? 'All Leads' : 'Assigned Only'}
                    </span>

                    {perms.canReassignLeads && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-surface-subtle text-ink border border-border">
                        ⚡ Reassign
                      </span>
                    )}

                    {perms.canDeleteLeads && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-status-rust/10 text-status-rust border border-status-rust/20">
                        🗑️ Delete
                      </span>
                    )}

                    {perms.canManageTeam && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-gold/10 text-gold border border-gold/30">
                        👥 Team Admin
                      </span>
                    )}

                    {perms.canConfigureSheets && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-status-sage/10 text-status-sage border border-status-sage/20">
                        📊 Sheet Sync
                      </span>
                    )}

                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 font-mono">
                      <ShieldCheck className="w-2.5 h-2.5" />
                      Safe OTP
                    </span>

                    {member.password && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 flex items-center gap-1 font-mono">
                        <KeyRound className="w-2.5 h-2.5" />
                        Pass Set
                      </span>
                    )}

                    {(() => {
                      const scope = resolvePhoneVisibility(member);
                      return (
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded border font-mono ${
                            scope === 'all'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : scope === 'assigned_only'
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                : 'bg-status-rust/10 text-status-rust border-status-rust/30'
                          }`}
                        >
                          {scope === 'all'
                            ? '🔓 All Mobile #s'
                            : scope === 'assigned_only'
                              ? '👤 Assigned #s Only'
                              : '🔒 All #s Hidden'}
                        </span>
                      );
                    })()}
                  </div>

                  {Array.isArray(perms.assignedLeadTypes) && perms.assignedLeadTypes.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      <span className="text-[9px] font-mono text-muted-text uppercase">Lead Types:</span>
                      {perms.assignedLeadTypes.map((lt) => (
                        <span
                          key={lt}
                          className="text-[9px] px-1.5 py-0.5 rounded bg-gold/15 text-gold border border-gold/30 font-mono font-semibold"
                        >
                          {lt}
                        </span>
                      ))}
                    </div>
                  )}

                  {(() => {
                    const sigUrl =
                      member.signatureUrl ||
                      (member.username?.toLowerCase() === 'satyam' ||
                      member.name.toLowerCase().includes('satyam')
                        ? SATYAM_SIGNATURE_DATA_URI
                        : undefined);
                    if (!sigUrl) return null;
                    return (
                      <div className="mt-2 pt-2 border-t border-border/50 flex items-center justify-between gap-2">
                        <span className="text-[9px] font-mono text-muted-text uppercase">
                          Authorized Signature:
                        </span>
                        <div className="px-2 py-1 rounded bg-white/95 border border-gold/30 shadow-xs">
                          <img
                            src={sigUrl}
                            alt={`${member.name} Signature`}
                            className="h-7 w-auto object-contain select-none"
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-border/60 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-muted-text font-mono">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-gold" />
                    {member.phone || 'Pune'}
                  </span>
                  <span className="truncate max-w-[140px]">{member.email}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openManageAccess(member)}
                    className="w-full text-xs border-gold/30 hover:border-gold hover:bg-gold/10 text-gold font-medium"
                  >
                    <Sliders className="w-3.5 h-3.5 mr-1" />
                    Manage Access
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setCurrentUser(member);
                      toast.success(`Switched role to ${member.name}!`, {
                        description: `Now viewing EUS CRM with ${member.role.replace('_', ' ')} permissions.`,
                      });
                    }}
                    className="w-full text-xs hover:bg-surface-subtle"
                    disabled={isCurrentUser}
                  >
                    <LogIn className="w-3.5 h-3.5 mr-1 text-muted-text" />
                    {isCurrentUser ? 'Active' : 'Switch To'}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 5. ADD TEAM MEMBER MODAL */}
      {showAddMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setShowAddMember(false)}
          />
          <div className="relative w-full max-w-xl bg-surface border border-gold/40 rounded-card p-6 shadow-2xl z-10 space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-border/80 pb-3">
              <div>
                <h3 className="font-serif font-semibold text-xl text-ink flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-gold" />
                  Add Team Member to EUS Interior CRM
                </h3>
                <p className="text-xs text-muted-text mt-0.5">
                  Create new member profile and assign granular CRM access rights.
                </p>
              </div>
              <button
                onClick={() => setShowAddMember(false)}
                className="text-muted-text hover:text-ink p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4">
              {/* Member Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Full Name *"
                  placeholder="e.g. Satyam Raj / Rohini Iyer"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
                <Input
                  label="Work Email *"
                  type="email"
                  placeholder="e.g. satyam.raj@eusinterior.in"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Phone Number (Pune/WhatsApp)"
                  placeholder="+91 98765 43210"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                />
                <Input
                  label="Job Title"
                  placeholder="e.g. Lead Business Development Consultant"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                />
              </div>

              {/* Login ID, Password & OTP Verification Settings (Admin Controlled) */}
              <div className="p-3.5 rounded-lg bg-surface-subtle border border-gold/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-gold" />
                    <span className="font-semibold text-xs text-ink">Admin Set Username, Password & Safe OTP</span>
                  </div>
                  <span className="text-[10px] bg-gold/15 text-gold px-2 py-0.5 rounded border border-gold/30 font-medium">
                    Admin Access Control
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-ink block mb-1">Set Username (Login ID) *</label>
                    <Input
                      type="text"
                      placeholder="e.g. satyam or sales01"
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ''))}
                    />
                    <span className="text-[10px] text-muted-text mt-1 block">Custom login username</span>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-ink block mb-1">Set Password *</label>
                    <div className="relative">
                      <Input
                        type={showFormPassword ? 'text' : 'password'}
                        placeholder="e.g. sales2024"
                        value={formPassword}
                        onChange={(e) => setFormPassword(e.target.value)}
                        className="pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowFormPassword(!showFormPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-text hover:text-ink p-1"
                        title={showFormPassword ? 'Hide password' : 'Show password'}
                      >
                        {showFormPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <span className="text-[10px] text-muted-text mt-1 block">Staff signs in with this password</span>
                  </div>

                  <div className="flex flex-col justify-center">
                    <label className="flex items-start gap-2.5 cursor-pointer p-2.5 rounded-lg bg-surface border border-border hover:border-gold/40 transition-colors">
                      <input
                        type="checkbox"
                        checked={formRequireOtp}
                        onChange={(e) => setFormRequireOtp(e.target.checked)}
                        className="mt-0.5 rounded border-border text-gold focus:ring-gold"
                      />
                      <div>
                        <span className="text-xs font-semibold text-ink block">Enforce Safe OTP</span>
                        <span className="text-[10px] text-muted-text block leading-tight">
                          Dispatches 6-digit verification code
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Role Selection */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-ink flex items-center justify-between">
                  <span>Assign Studio Role *</span>
                  <span className="text-[10px] text-muted-text font-normal">
                    Preloads recommended permission template
                  </span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { id: 'owner', label: 'Owner', desc: 'Studio Founder' },
                    { id: 'admin', label: 'Admin', desc: 'Operations & CRM' },
                    { id: 'manager', label: 'Manager', desc: 'Team Oversight' },
                    { id: 'sales_executive', label: 'Business Dev', desc: 'High-Touch Sales' },
                    { id: 'designer', label: 'Designer', desc: 'CAD & Visuals' },
                  ].map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => handleFormRoleChange(r.id as UserRole)}
                      className={`p-2.5 rounded-lg border text-left transition-all ${formRole === r.id
                        ? 'bg-gold/15 border-gold ring-1 ring-gold shadow-sm'
                        : 'bg-surface-subtle border-border hover:border-gold/40'
                        }`}
                    >
                      <span className="font-serif font-bold text-xs text-ink block capitalize">
                        {r.label}
                      </span>
                      <span className="text-[10px] text-muted-text block mt-0.5 line-clamp-1">
                        {r.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Sales Target */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-ink">
                    Monthly Target Quota (INR):
                  </label>
                  <span className="font-serif font-bold text-gold tabular-nums text-sm">
                    {formatINR(formTarget, true, currency)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { label: '₹30 Lakhs', val: 3000000 },
                    { label: '₹40 Lakhs', val: 4000000 },
                    { label: '₹50 Lakhs', val: 5000000 },
                    { label: '₹1 Crore', val: 10000000 },
                    { label: '₹2 Crores', val: 20000000 },
                  ].map((preset) => (
                    <button
                      type="button"
                      key={preset.val}
                      onClick={() => setFormTarget(preset.val)}
                      className={`px-2.5 py-1 rounded text-xs border font-mono transition-all ${formTarget === preset.val
                        ? 'bg-gold text-ink font-bold border-gold'
                        : 'bg-surface border-border text-muted-text hover:text-ink'
                        }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Granular Permissions Preview & Customization */}
              <div className="space-y-2 pt-2 border-t border-border/80">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-gold" />
                    Configure Granular Access Permissions
                  </label>
                  <span className="text-[10px] text-gold font-mono">
                    Max Discount: {formPermissions.maxDiscountPercent}%
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-surface-subtle p-3 rounded-lg border border-border">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPermissions.canViewAllLeads}
                      onChange={(e) =>
                        setFormPermissions({ ...formPermissions, canViewAllLeads: e.target.checked })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can View All Studio Leads</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPermissions.canReassignLeads}
                      onChange={(e) =>
                        setFormPermissions({ ...formPermissions, canReassignLeads: e.target.checked })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Reassign Leads Across Team</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPermissions.canDeleteLeads}
                      onChange={(e) =>
                        setFormPermissions({ ...formPermissions, canDeleteLeads: e.target.checked })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Delete Leads & Quotes</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPermissions.canManageTeam}
                      onChange={(e) =>
                        setFormPermissions({ ...formPermissions, canManageTeam: e.target.checked })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Manage Team & Quotas</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPermissions.canConfigureSheets}
                      onChange={(e) =>
                        setFormPermissions({ ...formPermissions, canConfigureSheets: e.target.checked })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Configure Google Sheets Sync</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPermissions.canExportData}
                      onChange={(e) =>
                        setFormPermissions({ ...formPermissions, canExportData: e.target.checked })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Export Data to CSV/Excel</span>
                  </label>

                  <div className="sm:col-span-2 pt-2 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="font-medium text-ink flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-gold" />
                      Lead Mobile Number Visibility:
                    </span>
                    <PhoneVisibilitySelector
                      value={formPermissions.phoneVisibility || (formPermissions.canViewOtherNumbers ? 'all' : 'assigned_only')}
                      disabled={formRole === 'admin' || formRole === 'owner'}
                      onChange={(nextScope) =>
                        setFormPermissions({
                          ...formPermissions,
                          phoneVisibility: nextScope,
                          canViewOtherNumbers: nextScope === 'all',
                        })
                      }
                    />
                  </div>
                </div>

                {/* Module Access Privileges */}
                <div className="space-y-1.5 pt-2 border-t border-border/80">
                  <label className="text-[11px] font-semibold text-ink flex items-center gap-1.5 uppercase font-mono tracking-wider">
                    <Sliders className="w-3.5 h-3.5 text-gold" />
                    Allowed CRM Modules Access (Admin Control)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-surface-subtle p-3 rounded-lg border border-border">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPermissions.canAccessDashboard !== false}
                        onChange={(e) =>
                          setFormPermissions({ ...formPermissions, canAccessDashboard: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><LayoutDashboard className="w-3 h-3 text-gold" /> Dashboard</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPermissions.canAccessFollowups !== false}
                        onChange={(e) =>
                          setFormPermissions({ ...formPermissions, canAccessFollowups: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><CalendarCheck className="w-3 h-3 text-gold" /> Follow-ups</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPermissions.canAccessCalendar !== false}
                        onChange={(e) =>
                          setFormPermissions({ ...formPermissions, canAccessCalendar: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3 text-gold" /> Site Agenda</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPermissions.canAccessProjects !== false}
                        onChange={(e) =>
                          setFormPermissions({ ...formPermissions, canAccessProjects: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><Briefcase className="w-3 h-3 text-gold" /> Execution</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPermissions.canAccessReports !== false}
                        onChange={(e) =>
                          setFormPermissions({ ...formPermissions, canAccessReports: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><BarChart3 className="w-3 h-3 text-gold" /> Reports</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/80">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddMember(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="bronze-glow" size="sm" className="shadow-gold-sm">
                  <Check className="w-4 h-4 mr-1.5" />
                  Add Team Member
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MANAGE ACCESS & PERMISSIONS MODAL */}
      {managingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setManagingMember(null)}
          />
          <div className="relative w-full max-w-xl bg-surface border border-gold/50 rounded-card p-6 shadow-2xl z-10 space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src={managingMember.avatar}
                  alt={managingMember.name}
                  className="w-10 h-10 rounded-full object-cover border border-gold/40"
                />
                <div>
                  <h3 className="font-serif font-semibold text-lg text-ink">
                    Manage Access: {managingMember.name}
                  </h3>
                  <p className="text-xs text-muted-text">
                    Update role, status, quota target, and granular access switches.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setManagingMember(null)}
                className="text-muted-text hover:text-ink p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Editable Fields */}
            <div className="space-y-4 text-xs">
              {/* Account Status Switcher */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-subtle border border-border">
                <div>
                  <span className="font-semibold text-ink block">Account Access Status</span>
                  <span className="text-[11px] text-muted-text">
                    Suspended members cannot log in or manage active leads.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditStatus('active')}
                    className={`px-3 py-1 rounded text-xs font-medium transition-all ${editStatus === 'active'
                      ? 'bg-status-sage text-white font-bold'
                      : 'bg-surface border border-border text-muted-text'
                      }`}
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStatus('inactive')}
                    className={`px-3 py-1 rounded text-xs font-medium transition-all ${editStatus === 'inactive'
                      ? 'bg-status-rust text-white font-bold'
                      : 'bg-surface border border-border text-muted-text'
                      }`}
                  >
                    Suspended
                  </button>
                </div>
              </div>

              {/* Role Selection */}
              <div className="space-y-1.5">
                <label className="font-semibold text-ink">Assigned Role</label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(['owner', 'admin', 'manager', 'sales_executive', 'designer'] as UserRole[]).map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => {
                        setEditRole(r);
                        // Merge base defaults
                        setEditPermissions({
                          ...DEFAULT_ROLE_PERMISSIONS[r],
                          ...editPermissions,
                        });
                      }}
                      className={`p-2 rounded-lg border text-center transition-all ${editRole === r
                        ? 'bg-gold/15 border-gold ring-1 ring-gold font-bold text-ink'
                        : 'bg-surface-subtle border-border text-muted-text hover:text-ink'
                        }`}
                    >
                      <span className="capitalize">{r === 'sales_executive' ? 'Business Dev' : r}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Contact & Username edit */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <Input
                  label="Username (Login ID) *"
                  value={editUsername}
                  placeholder="e.g. satyam or sales01"
                  onChange={(e) => setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ''))}
                />
                <Input
                  label="Login Email *"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
                <Input
                  label="Title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                <Input
                  label="Phone / Mobile ID"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>

              {/* Admin Access: Set ID, Password & OTP Verification */}
              <div className="p-3.5 rounded-lg bg-surface-subtle border border-gold/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-gold" />
                    <span className="font-semibold text-xs text-ink">Admin Set Username, Password & OTP Security</span>
                  </div>
                  <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30 font-mono">
                    Admin Vault Control
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-ink block mb-1">Set / Change Account Password</label>
                    <div className="relative">
                      <Input
                        type={showEditPassword ? 'text' : 'password'}
                        placeholder="Enter new password (e.g. sales2024)"
                        value={editPassword}
                        onChange={(e) => setEditPassword(e.target.value)}
                        className="pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditPassword(!showEditPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-text hover:text-ink p-1"
                        title={showEditPassword ? 'Hide password' : 'Show password'}
                      >
                        {showEditPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <span className="text-[10px] text-muted-text mt-1 block">
                      Admin password override for {managingMember.name}
                    </span>
                  </div>

                  <div className="flex flex-col justify-center">
                    <label className="flex items-start gap-2.5 cursor-pointer p-2.5 rounded-lg bg-surface border border-border hover:border-gold/40 transition-colors">
                      <input
                        type="checkbox"
                        checked={editRequireOtp}
                        onChange={(e) => setEditRequireOtp(e.target.checked)}
                        className="mt-0.5 rounded border-border text-gold focus:ring-gold"
                      />
                      <div>
                        <span className="text-xs font-semibold text-ink block">Enforce Safe OTP Verification</span>
                        <span className="text-[10px] text-muted-text block leading-tight">
                          Requires 6-digit OTP verification when {managingMember.name} logs in
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Monthly Target */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-ink">Monthly Target (INR):</label>
                  <span className="font-serif font-bold text-gold tabular-nums">
                    {formatINR(editTarget, true, currency)}
                  </span>
                </div>
                <Input
                  type="number"
                  value={editTarget}
                  onChange={(e) => setEditTarget(Number(e.target.value))}
                />
              </div>

              {/* Discount Cap Slider */}
              <div className="space-y-1.5 p-3 rounded-lg bg-surface-subtle border border-border">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-ink flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5 text-gold" />
                    Maximum Discount / Concession Approval Cap:
                  </label>
                  <span className="font-serif font-bold text-gold text-sm font-mono">
                    {editPermissions.maxDiscountPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  step="1"
                  value={editPermissions.maxDiscountPercent}
                  onChange={(e) =>
                    setEditPermissions({
                      ...editPermissions,
                      maxDiscountPercent: Number(e.target.value),
                    })
                  }
                  className="w-full accent-gold cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-muted-text font-mono">
                  <span>0% (No Concession)</span>
                  <span>3% (BD standard)</span>
                  <span>10% (Manager standard)</span>
                  <span>25% (Admin max)</span>
                </div>
              </div>

              {/* Granular Permission Switches */}
              <div className="space-y-2 pt-2 border-t border-border/80">
                <label className="font-semibold text-ink block">
                  Granular Permission Overrides:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-surface-subtle p-3 rounded-lg border border-border">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canViewAllLeads}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canViewAllLeads: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can View All Studio Leads</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canCreateLeads}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canCreateLeads: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Create Inquiries & Leads</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canEditLeads}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canEditLeads: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Edit Leads & Follow-ups</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canDeleteLeads}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canDeleteLeads: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Delete Leads & Quotations</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canReassignLeads}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canReassignLeads: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Reassign Leads Across Team</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canManageTeam}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canManageTeam: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Manage Team & Assign Access</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canConfigureSheets}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canConfigureSheets: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Configure Google Sheets Sync</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canExportData}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canExportData: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can Export Data to CSV/Excel</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPermissions.canViewFinancials}
                      onChange={(e) =>
                        setEditPermissions({
                          ...editPermissions,
                          canViewFinancials: e.target.checked,
                        })
                      }
                      className="rounded border-border text-gold focus:ring-gold"
                    />
                    <span>Can View Studio Revenue & P&L</span>
                  </label>

                  <div className="sm:col-span-2 pt-2 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-medium text-ink flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-gold" />
                        Lead Mobile Number Visibility:
                      </span>
                      <p className="text-[10px] text-muted-text">
                        Control whether {managingMember.name} can see all numbers, only assigned leads&apos; numbers, or no numbers at all.
                      </p>
                    </div>
                    <PhoneVisibilitySelector
                      value={editPermissions.phoneVisibility || (editPermissions.canViewOtherNumbers ? 'all' : 'assigned_only')}
                      disabled={editRole === 'admin' || editRole === 'owner'}
                      onChange={(nextScope) =>
                        setEditPermissions({
                          ...editPermissions,
                          phoneVisibility: nextScope,
                          canViewOtherNumbers: nextScope === 'all',
                        })
                      }
                    />
                  </div>
                </div>

                {/* Assigned Lead Types Selector (Meta Ads, BuyOut, Google Ads, etc.) */}
                <div className="space-y-1.5 pt-2 border-t border-border/80">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-ink flex items-center gap-1.5 uppercase font-mono tracking-wider">
                      <Layers className="w-3.5 h-3.5 text-gold" />
                      Assigned Lead Types (Auto-Route &amp; Access)
                    </label>
                    <span className="text-[10px] font-mono text-muted-text">
                      {(editPermissions.assignedLeadTypes || []).length} selected
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-3 rounded-lg bg-surface-subtle border border-border">
                    {LEAD_TYPE_OPTIONS.map((lt) => {
                      const activeList = editPermissions.assignedLeadTypes || [];
                      const isSelected = activeList.includes(lt);
                      return (
                        <button
                          key={lt}
                          type="button"
                          onClick={() => {
                            const nextTypes = isSelected
                              ? activeList.filter((item) => item !== lt)
                              : [...activeList, lt];
                            setEditPermissions({
                              ...editPermissions,
                              assignedLeadTypes: nextTypes,
                            });
                          }}
                          className={`px-2 py-1 rounded-chip text-[11px] font-mono border transition-colors ${
                            isSelected
                              ? 'bg-gold/15 border-gold text-gold font-bold'
                              : 'bg-surface border-border text-muted-text hover:text-ink'
                          }`}
                        >
                          {lt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Module Access Privileges (Admin Configurable) */}
                <div className="space-y-1.5 pt-2 border-t border-border/80">
                  <label className="text-[11px] font-semibold text-ink flex items-center gap-1.5 uppercase font-mono tracking-wider">
                    <Sliders className="w-3.5 h-3.5 text-gold" />
                    Allowed CRM Modules Access (Admin Override)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-surface-subtle p-3 rounded-lg border border-border">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editPermissions.canAccessDashboard !== false}
                        onChange={(e) =>
                          setEditPermissions({ ...editPermissions, canAccessDashboard: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><LayoutDashboard className="w-3 h-3 text-gold" /> Dashboard</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editPermissions.canAccessFollowups !== false}
                        onChange={(e) =>
                          setEditPermissions({ ...editPermissions, canAccessFollowups: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><CalendarCheck className="w-3 h-3 text-gold" /> Follow-ups</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editPermissions.canAccessCalendar !== false}
                        onChange={(e) =>
                          setEditPermissions({ ...editPermissions, canAccessCalendar: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3 text-gold" /> Site Agenda</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editPermissions.canAccessProjects !== false}
                        onChange={(e) =>
                          setEditPermissions({ ...editPermissions, canAccessProjects: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><Briefcase className="w-3 h-3 text-gold" /> Execution</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editPermissions.canAccessReports !== false}
                        onChange={(e) =>
                          setEditPermissions({ ...editPermissions, canAccessReports: e.target.checked })
                        }
                        className="rounded border-border text-gold focus:ring-gold"
                      />
                      <span className="flex items-center gap-1"><BarChart3 className="w-3 h-3 text-gold" /> Reports</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Danger Zone: Remove Member */}
              {managingMember.role !== 'admin' && managingMember.role !== 'owner' && (
                <div className="pt-3 border-t border-status-rust/30 flex items-center justify-between">
                  <div>
                    <span className="text-status-rust font-semibold block">Remove from Studio</span>
                    <span className="text-[10px] text-muted-text">
                      Permanently revoke access and remove profile.
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDeleteMember(managingMember.id)}
                    className="text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                    Delete Member
                  </Button>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/80">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setManagingMember(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="bronze-glow"
                size="sm"
                onClick={handleSaveMemberAccess}
                className="shadow-gold-sm"
              >
                <Check className="w-4 h-4 mr-1.5" />
                Save Access Changes
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
