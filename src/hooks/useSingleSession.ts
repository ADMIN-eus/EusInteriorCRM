import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from 'sonner';

/**
 * Enforces single-device login per user account.
 * When a user logs in on another device or window, any older active session
 * is automatically invalidated and logged out.
 */
export function useSingleSession() {
  const navigate = useNavigate();
  const { currentUser, isAuthenticated, activeSessionId, logout } = useAuthStore();
  const isLoggingOutRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !currentUser || !currentUser.id) {
      return;
    }

    isLoggingOutRef.current = false;
    const currentUserId = currentUser.id;
    const currentSessionId = activeSessionId || currentUser.currentSessionId;

    // Terminate session helper
    const handleRemoteLogout = (reason = 'Another device or window logged into your account.') => {
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;

      logout();
      toast.error('Session Terminated', {
        description: `${reason} You have been automatically logged out for security.`,
        duration: 9000,
      });
      navigate('/login', { replace: true });
    };

    // 1. BroadcastChannel listener (instant real-time cross-tab & window notification)
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('eus_session_sync');
        channel.onmessage = (event) => {
          const data = event.data;
          if (
            data &&
            data.type === 'NEW_LOGIN' &&
            data.userId === currentUserId &&
            data.sessionId &&
            currentSessionId &&
            data.sessionId !== currentSessionId
          ) {
            handleRemoteLogout('A new login was detected on another device or window.');
          }
        };
      }
    } catch {}

    // 2. Storage event listener (fires across windows / tabs sharing localStorage)
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === `eus_active_session_${currentUserId}` && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.sessionId && currentSessionId && parsed.sessionId !== currentSessionId) {
            handleRemoteLogout('A newer login session was initiated on another device.');
          }
        } catch {}
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // 3. Periodic verification pulse (every 2.5 seconds)
    const interval = setInterval(() => {
      if (isLoggingOutRef.current) return;

      try {
        const stored = localStorage.getItem(`eus_active_session_${currentUserId}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.sessionId && currentSessionId && parsed.sessionId !== currentSessionId) {
            handleRemoteLogout('Your session was superseded by a login on another device.');
          }
        }
      } catch {}
    }, 2500);

    // 4. Tab visibility change check (when user switches back to this tab)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !isLoggingOutRef.current) {
        try {
          const stored = localStorage.getItem(`eus_active_session_${currentUserId}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && parsed.sessionId && currentSessionId && parsed.sessionId !== currentSessionId) {
              handleRemoteLogout('While you were away, your account was signed in on another device.');
            }
          }
        } catch {}
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (channel) {
        channel.close();
      }
      window.removeEventListener('storage', handleStorageEvent);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentUser?.id, activeSessionId, isAuthenticated, logout, navigate]);
}
