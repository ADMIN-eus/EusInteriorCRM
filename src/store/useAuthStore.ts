import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, UserRole, UserPermissions } from '@/types';
import { SEED_USERS } from '@/data/seed';
import { auditLog } from '@/store/useAuditStore';
import { saveUserToDb, saveUsersToDb, deleteUserFromDb } from '@/services/db';
import { pushUserToSupabase, pushAllUsersToSupabase, deleteUserFromSupabase } from '@/services/supabaseService';
import {
  pushUserToMongo,
  pushAllUsersToMongo,
  deleteUserFromMongo,
  pushLoginEventToMongo,
} from '@/services/mongoService';

export interface ActiveOtpState {
  code: string;
  identifier: string;
  expiresAt: number;
  attemptsLeft: number;
}

interface AuthState {
  currentUser: User;
  users: User[];
  isAuthenticated: boolean;
  activeOtp: ActiveOtpState | null;
  activeSessionId: string | null;
  failedAttempts: number;
  lockoutUntil: number | null;
  setCurrentUser: (user: User) => void;
  login: (user: User) => void;
  logout: () => void;
  generateOtp: (identifier: string) => { success: boolean; otp?: string; error?: string; user?: User };
  verifyOtp: (identifier: string, code: string) => { success: boolean; user?: User; error?: string };
  authenticateWithCredentials: (
    identifier: string,
    passwordOrPin?: string
  ) => { success: boolean; user?: User; error?: string; requiresOtp?: boolean; otp?: string };
  loginWithPassword: (
    usernameOrEmail: string,
    password: string
  ) => { success: boolean; user?: User; error?: string };
  switchRole: (role: UserRole) => void;
  getUserById: (id: string) => User | undefined;
  addUser: (userData: Omit<User, 'id'>) => User;
  updateUser: (id: string, updates: Partial<User>) => void;
  setUserCredentials: (
    userId: string,
    data: { username?: string; email?: string; phone?: string; password?: string; requireOtp?: boolean }
  ) => void;
  deleteUser: (id: string) => boolean;
  toggleUserStatus: (id: string) => void;
  updateUserPermissions: (id: string, permissions: Partial<UserPermissions>) => void;
  resetUsers: () => void;
}

function findUserByIdentifier(users: User[], identifier: string): User | undefined {
  const clean = identifier.trim().toLowerCase();
  const digits = clean.replace(/[^0-9]/g, '');
  return users.find((u) => {
    // 1. Strict exact username match (case-insensitive)
    if (u.username && u.username.toLowerCase() === clean) return true;
    // 2. Strict exact email match (case-insensitive)
    if (u.email && u.email.toLowerCase() === clean) return true;
    // 3. Strict 10-digit mobile number match
    if (digits.length === 10 && u.phone && u.phone.replace(/[^0-9]/g, '').slice(-10) === digits) return true;
    return false;
  });
}

export const UNVERIFIED_GUEST: User = {
  id: 'guest',
  name: 'Unverified Guest',
  title: 'Guest',
  email: '',
  phone: '',
  role: 'sales_executive',
  target: 0,
  achieved: 0,
};

function getPersistedUsersList(): User[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem('eus_auth_storage_v9');
      if (raw) {
        const parsed = JSON.parse(raw);
        const list = parsed?.state?.users;
        if (Array.isArray(list) && list.length > 0) {
          return list;
        }
      }
    }
  } catch {}
  return SEED_USERS;
}

function getInitialSession(): { isAuthenticated: boolean; currentUser: User; activeSessionId: string | null } {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = sessionStorage.getItem('eus_session_token');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.userId && parsed?.sessionId && parsed?.timestamp) {
          // Session max 24 hours
          const isExpired = Date.now() - parsed.timestamp > 24 * 60 * 60 * 1000;
          if (!isExpired) {
            const usersList = getPersistedUsersList();
            const user =
              usersList.find((u) => u.id === parsed.userId) ||
              SEED_USERS.find((u) => u.id === parsed.userId);
            if (user && user.status !== 'inactive') {
              return {
                isAuthenticated: true,
                currentUser: { ...user, currentSessionId: parsed.sessionId },
                activeSessionId: parsed.sessionId,
              };
            }
          }
        }
      }
    }
  } catch {}
  return {
    isAuthenticated: false,
    currentUser: UNVERIFIED_GUEST,
    activeSessionId: null,
  };
}

const initialAuth = getInitialSession();

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: initialAuth.currentUser,
      users: SEED_USERS,
      isAuthenticated: initialAuth.isAuthenticated,
      activeOtp: null,
      activeSessionId: initialAuth.activeSessionId,
      failedAttempts: 0,
      lockoutUntil: null,

      setCurrentUser: (user: User) => set({ currentUser: user }),

      login: (user: User) => {
        const sessionId = 'eus_sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
        const updatedUser: User = {
          ...user,
          currentSessionId: sessionId,
          lastLoginAt: new Date().toISOString(),
        };

        // Broadcast new login to all other open tabs/windows
        try {
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            const channel = new BroadcastChannel('eus_session_sync');
            channel.postMessage({
              type: 'NEW_LOGIN',
              userId: user.id,
              sessionId,
              timestamp: Date.now(),
            });
            channel.close();
          }
        } catch {}

        // Update cross-tab / cross-window storage key
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            localStorage.setItem(
              `eus_active_session_${user.id}`,
              JSON.stringify({ sessionId, timestamp: Date.now() })
            );
          }
        } catch {}

        // Save session strictly to sessionStorage (tab-bound, clears on browser close)
        try {
          if (typeof window !== 'undefined' && window.sessionStorage) {
            sessionStorage.setItem(
              'eus_session_token',
              JSON.stringify({ userId: user.id, sessionId, timestamp: Date.now() })
            );
          }
        } catch {}

        set((state) => ({
          currentUser: updatedUser,
          activeSessionId: sessionId,
          isAuthenticated: true,
          activeOtp: null,
          users: state.users.map((u) => (u.id === user.id ? updatedUser : u)),
        }));

        auditLog({
          action: 'auth',
          category: 'auth',
          severity: 'success',
          title: `User Signed In: ${user.name}`,
          description: `${user.name} (${user.role.toUpperCase()}) authenticated successfully via password. Single-device session token active.`,
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          metadata: { sessionId, role: user.role, email: user.email },
        });

        saveUserToDb(updatedUser).catch(() => {});
        pushUserToSupabase(updatedUser).catch(() => {});
        pushUserToMongo(updatedUser).catch(() => {});
        pushLoginEventToMongo({
          id: `login-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          eventType: 'login_success',
          userId: user.id,
          userName: user.name,
          usernameOrIdentifier: user.username || user.email,
          role: user.role,
          sessionId,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
          timestamp: new Date().toISOString(),
          details: 'Successful sign-in',
        }).catch(() => {});
      },

      logout: () => {
        const user = get().currentUser;
        if (user && user.id !== 'guest') {
          auditLog({
            action: 'auth',
            category: 'auth',
            severity: 'info',
            title: `User Signed Out: ${user.name}`,
            description: `${user.name} (${user.role.toUpperCase()}) closed session and logged out.`,
            actorId: user.id,
            actorName: user.name,
            actorRole: user.role,
          });
          pushLoginEventToMongo({
            id: `logout-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            eventType: 'logout',
            userId: user.id,
            userName: user.name,
            usernameOrIdentifier: user.username || user.email,
            role: user.role,
            sessionId: get().activeSessionId || undefined,
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
            timestamp: new Date().toISOString(),
            details: 'Manual logout',
          }).catch(() => {});
        }

        try {
          if (typeof window !== 'undefined' && window.sessionStorage) {
            sessionStorage.removeItem('eus_session_token');
          }
        } catch {}

        set({
          isAuthenticated: false,
          activeOtp: null,
          activeSessionId: null,
          currentUser: UNVERIFIED_GUEST,
        });
      },

      generateOtp: (identifier: string) => {
        const user = findUserByIdentifier(get().users, identifier);
        if (!user) {
          return {
            success: false,
            error: 'No registered studio account found for this email or mobile number.',
          };
        }

        if (user.status === 'inactive') {
          return {
            success: false,
            error: 'This account has been suspended by Studio Administration. Please contact HR or IT.',
          };
        }

        // Generate genuine 6-digit cryptographic-style OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity

        set({
          activeOtp: {
            code: otp,
            identifier: identifier.trim().toLowerCase(),
            expiresAt,
            attemptsLeft: 3,
          },
        });

        return {
          success: true,
          otp,
          user,
        };
      },

      verifyOtp: (identifier: string, code: string) => {
        const state = get();
        const user = findUserByIdentifier(state.users, identifier);
        if (!user) {
          return { success: false, error: 'User account not found.' };
        }

        if (user.status === 'inactive') {
          return { success: false, error: 'Account suspended.' };
        }

        const activeOtp = state.activeOtp;
        if (!activeOtp) {
          return { success: false, error: 'No active OTP verification found. Please request a new code.' };
        }

        if (Date.now() > activeOtp.expiresAt) {
          set({ activeOtp: null });
          return { success: false, error: 'Verification code has expired. Please request a fresh code.' };
        }

        if (activeOtp.attemptsLeft <= 0) {
          set({ activeOtp: null });
          return { success: false, error: 'Maximum attempts exceeded. Please generate a new verification code.' };
        }

        const cleanInput = code.trim();
        if (cleanInput !== activeOtp.code) {
          const remaining = activeOtp.attemptsLeft - 1;
          set({
            activeOtp: {
              ...activeOtp,
              attemptsLeft: remaining,
            },
          });
          if (remaining <= 0) {
            return {
              success: false,
              error: 'Invalid verification code. All attempts exhausted. Please request a new code.',
            };
          }
          return {
            success: false,
            error: `Incorrect verification code. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining.`,
          };
        }

        // Correct verification
        state.login(user);
        set({ activeOtp: null });
        return { success: true, user };
      },

      authenticateWithCredentials: (identifier: string, passwordOrPin?: string) => {
        const user = findUserByIdentifier(get().users, identifier);
        if (!user) {
          return {
            success: false,
            error: 'No registered account found with these credentials.',
          };
        }

        if (user.status === 'inactive') {
          return {
            success: false,
            error: 'This account has been suspended by Studio Administration.',
          };
        }

        // Validate password if provided or configured
        if (passwordOrPin && user.password) {
          const pass = passwordOrPin.trim();
          if (pass !== user.password) {
            return {
              success: false,
              error: 'Invalid password. Please check your credentials.',
            };
          }
        }

        // Check if OTP verification is required (default true for ultra-safe security)
        const requireOtp = user.requireOtp !== false;
        if (requireOtp) {
          const otpRes = get().generateOtp(identifier);
          return {
            success: true,
            user,
            requiresOtp: true,
            otp: otpRes.otp,
          };
        }

        get().login(user);
        return { success: true, user, requiresOtp: false };
      },

      loginWithPassword: (usernameOrEmail: string, password: string) => {
        const state = get();
        const now = Date.now();

        // 1. Check if security lockout is active
        if (state.lockoutUntil && now < state.lockoutUntil) {
          const remainingSecs = Math.ceil((state.lockoutUntil - now) / 1000);
          return {
            success: false,
            error: `Security Lockout: Too many failed login attempts. Please wait ${remainingSecs}s before retrying.`,
          };
        }

        const cleanInput = (usernameOrEmail || '').trim();
        const cleanPass = (password || '').trim();

        if (!cleanInput || !cleanPass) {
          return {
            success: false,
            error: 'Both username and password are required to sign in.',
          };
        }

        const user = findUserByIdentifier(state.users, cleanInput);
        const maxAttempts = 5;

        // Security check: exact username and exact password matching
        if (!user || !user.password || cleanPass !== user.password) {
          const newFailed = (state.failedAttempts || 0) + 1;

          if (newFailed >= maxAttempts) {
            const lockoutDuration = 5 * 60 * 1000; // 5 minutes lockout
            set({
              failedAttempts: newFailed,
              lockoutUntil: now + lockoutDuration,
            });

            auditLog({
              action: 'security',
              category: 'auth',
              severity: 'danger',
              title: 'CRITICAL: Portal Lockout Triggered',
              description: `5 consecutive failed login attempts detected on identifier "${cleanInput}". Access locked for 5 minutes.`,
              actorId: 'security-sentinel',
              actorName: cleanInput || 'Unknown User',
              actorRole: 'unauthenticated',
              metadata: { failedAttempts: newFailed, lockoutDurationMs: lockoutDuration },
            });

            pushLoginEventToMongo({
              id: `lockout-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              eventType: 'lockout_triggered',
              usernameOrIdentifier: cleanInput,
              userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
              timestamp: new Date().toISOString(),
              details: `5 consecutive failed login attempts on ${cleanInput}`,
            }).catch(() => {});

            return {
              success: false,
              error: 'Security Lockout: 5 failed login attempts. Portal locked for 5 minutes.',
            };
          }

          set({ failedAttempts: newFailed });
          const remaining = maxAttempts - newFailed;

          auditLog({
            action: 'security',
            category: 'auth',
            severity: 'warning',
            title: 'Failed Login Attempt',
            description: `Failed login attempt for identifier "${cleanInput}". (${remaining} attempt${remaining === 1 ? '' : 's'} remaining)`,
            actorId: 'guest',
            actorName: cleanInput || 'Unknown User',
            actorRole: 'unauthenticated',
            metadata: { identifier: cleanInput, remainingAttempts: remaining },
          });

          pushLoginEventToMongo({
            id: `fail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            eventType: 'login_failed',
            usernameOrIdentifier: cleanInput,
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
            timestamp: new Date().toISOString(),
            details: `Invalid login attempt (${remaining} remaining)`,
          }).catch(() => {});

          return {
            success: false,
            error: `Invalid credentials. Please verify your username and password. (${remaining} attempt${remaining === 1 ? '' : 's'} remaining)`,
          };
        }

        if (user.status === 'inactive') {
          return {
            success: false,
            error: 'This account has been suspended by Studio Administration. Access denied.',
          };
        }

        // Credentials are completely valid: reset security counters and issue session
        set({
          failedAttempts: 0,
          lockoutUntil: null,
        });

        get().login(user);
        return { success: true, user };
      },

      setUserCredentials: (
        userId: string,
        data: { username?: string; email?: string; phone?: string; password?: string; requireOtp?: boolean }
      ) => {
        set((state) => {
          const updatedUsers = state.users.map((u) =>
            u.id === userId ? { ...u, ...data } : u
          );
          const updatedCurrent =
            state.currentUser.id === userId
              ? { ...state.currentUser, ...data }
              : state.currentUser;
          return { users: updatedUsers, currentUser: updatedCurrent };
        });
        const updatedUser = get().users.find((u) => u.id === userId);
        if (updatedUser) {
          saveUserToDb(updatedUser).catch(() => {});
          pushUserToSupabase(updatedUser).catch(() => {});
          pushUserToMongo(updatedUser).catch(() => {});
        }
      },

      switchRole: (role: UserRole) => {
        if (!get().isAuthenticated || get().currentUser.role !== 'admin') {
          return;
        }
        const found = get().users.find((u) => u.role === role);
        if (found) {
          set({ currentUser: found });
        }
      },

      getUserById: (id: string) => {
        return get().users.find((u) => u.id === id);
      },

      addUser: (userData: Omit<User, 'id'>) => {
        const id = `user-${Date.now()}`;
        const newUser: User = {
          ...userData,
          id,
          avatar:
            userData.avatar ||
            `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80`,
          status: userData.status || 'active',
          joinedAt: userData.joinedAt || new Date().toISOString().split('T')[0],
        };
        set((state) => ({
          users: [...state.users, newUser],
        }));
        saveUserToDb(newUser).catch(() => {});
        pushUserToSupabase(newUser).catch(() => {});
        pushUserToMongo(newUser).catch(() => {});
        return newUser;
      },

      updateUser: (id: string, updates: Partial<User>) => {
        set((state) => {
          const updatedUsers = state.users.map((u) =>
            u.id === id ? { ...u, ...updates } : u
          );
          const updatedCurrent =
            state.currentUser.id === id
              ? { ...state.currentUser, ...updates }
              : state.currentUser;
          return {
            users: updatedUsers,
            currentUser: updatedCurrent,
          };
        });
        const updatedUser = get().users.find((u) => u.id === id);
        if (updatedUser) {
          saveUserToDb(updatedUser).catch(() => {});
          pushUserToSupabase(updatedUser).catch(() => {});
          pushUserToMongo(updatedUser).catch(() => {});
        }
      },

      deleteUser: (id: string) => {
        const state = get();
        if (state.users.length <= 1) return false;
        const target = state.users.find((u) => u.id === id);
        if (!target) return false;

        let newCurrent = state.currentUser;
        if (state.currentUser.id === id) {
          const remaining = state.users.filter((u) => u.id !== id);
          newCurrent = remaining[0];
        }

        set((s) => ({
          users: s.users.filter((u) => u.id !== id),
          currentUser: newCurrent,
        }));
        deleteUserFromDb(id).catch(() => {});
        deleteUserFromSupabase(id).catch(() => {});
        deleteUserFromMongo(id).catch(() => {});
        return true;
      },

      toggleUserStatus: (id: string) => {
        set((state) => {
          const updatedUsers: User[] = state.users.map((u) => {
            if (u.id === id) {
              const nextStatus: 'active' | 'inactive' =
                u.status === 'inactive' ? 'active' : 'inactive';
              return { ...u, status: nextStatus };
            }
            return u;
          });
          const nextCurrentStatus: 'active' | 'inactive' =
            state.currentUser.status === 'inactive' ? 'active' : 'inactive';
          const updatedCurrent: User =
            state.currentUser.id === id
              ? {
                  ...state.currentUser,
                  status: nextCurrentStatus,
                }
              : state.currentUser;
          return { users: updatedUsers, currentUser: updatedCurrent };
        });
        const updatedUser = get().users.find((u) => u.id === id);
        if (updatedUser) {
          saveUserToDb(updatedUser).catch(() => {});
          pushUserToSupabase(updatedUser).catch(() => {});
          pushUserToMongo(updatedUser).catch(() => {});
        }
      },

      updateUserPermissions: (id: string, permissions: Partial<UserPermissions>) => {
        set((state) => {
          const updatedUsers = state.users.map((u) => {
            if (u.id === id) {
              return {
                ...u,
                permissions: {
                  ...(u.permissions || {}),
                  ...permissions,
                },
              };
            }
            return u;
          });
          const updatedCurrent =
            state.currentUser.id === id
              ? {
                  ...state.currentUser,
                  permissions: {
                    ...(state.currentUser.permissions || {}),
                    ...permissions,
                  },
                }
              : state.currentUser;
          return { users: updatedUsers, currentUser: updatedCurrent };
        });
        const updatedUser = get().users.find((u) => u.id === id);
        if (updatedUser) {
          saveUserToDb(updatedUser).catch(() => {});
          pushUserToSupabase(updatedUser).catch(() => {});
          pushUserToMongo(updatedUser).catch(() => {});
        }
      },

      resetUsers: () => {
        set({ users: SEED_USERS, currentUser: UNVERIFIED_GUEST, isAuthenticated: false });
        saveUsersToDb(SEED_USERS).catch(() => {});
        pushAllUsersToSupabase(SEED_USERS).catch(() => {});
        pushAllUsersToMongo(SEED_USERS).catch(() => {});
      },
    }),
    {
      name: 'eus_auth_storage_v9',
      version: 1,
      partialize: (state) => ({
        users: state.users,
        failedAttempts: state.failedAttempts,
        lockoutUntil: state.lockoutUntil,
      }),
    }
  )
);


