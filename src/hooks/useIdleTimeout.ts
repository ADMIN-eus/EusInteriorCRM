import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import { toast } from 'sonner';

/**
 * Automatically logs out the user and redirects to /login
 * when no user interaction (clicks, keys, mouse moves, scrolls) is detected for the timeout duration.
 */
export function useIdleTimeout() {
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuthStore();
  const idleTimeoutMinutes = useUiStore((s) => s.idleTimeoutMinutes ?? 15);

  const lastActivityRef = useRef<number>(Date.now());
  const isLoggingOutRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isAuthenticated || idleTimeoutMinutes <= 0) {
      return;
    }

    const timeoutMs = idleTimeoutMinutes * 60 * 1000;
    lastActivityRef.current = Date.now();
    isLoggingOutRef.current = false;

    // Throttle activity updates to once per 2 seconds to keep performance silky smooth
    let lastThrottledTime = 0;
    const updateActivity = () => {
      const now = Date.now();
      if (now - lastThrottledTime > 2000) {
        lastThrottledTime = now;
        lastActivityRef.current = now;
      }
    };

    // User activity events to listen to
    const activityEvents = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'wheel',
      'click',
    ];

    activityEvents.forEach((event) => {
      window.addEventListener(event, updateActivity, { passive: true });
    });

    // Check inactivity every 5 seconds
    const interval = setInterval(() => {
      if (isLoggingOutRef.current) return;

      const idleDuration = Date.now() - lastActivityRef.current;
      if (idleDuration >= timeoutMs) {
        isLoggingOutRef.current = true;
        logout();
        toast.info('Session Timed Out', {
          description: `You have been automatically logged out after ${idleTimeoutMinutes} minutes of inactivity for security.`,
          duration: 6000,
        });
        navigate('/login', { replace: true });
      }
    }, 5000);

    // Also check on tab visibility change (e.g. user returns after being away)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const idleDuration = Date.now() - lastActivityRef.current;
        if (idleDuration >= timeoutMs && !isLoggingOutRef.current) {
          isLoggingOutRef.current = true;
          logout();
          toast.info('Session Timed Out', {
            description: `You have been logged out due to inactivity while away.`,
            duration: 6000,
          });
          navigate('/login', { replace: true });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      activityEvents.forEach((event) => {
        window.removeEventListener(event, updateActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, idleTimeoutMinutes, logout, navigate]);
}
