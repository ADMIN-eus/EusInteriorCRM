import React, { useEffect, Suspense, lazy, Component } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useUiStore } from '@/store/useUiStore';

// Lazy-loaded route chunks for fast initial bundle and instant page transitions
const Dashboard = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Leads = lazy(() => import('@/pages/Leads').then((m) => ({ default: m.Leads })));
const LeadDetail = lazy(() => import('@/pages/LeadDetail').then((m) => ({ default: m.LeadDetail })));
const FollowUps = lazy(() => import('@/pages/FollowUps').then((m) => ({ default: m.FollowUps })));
const CalendarView = lazy(() => import('@/pages/CalendarView').then((m) => ({ default: m.CalendarView })));
const Quotations = lazy(() => import('@/pages/Quotations').then((m) => ({ default: m.Quotations })));
const Projects = lazy(() => import('@/pages/Projects').then((m) => ({ default: m.Projects })));
const Team = lazy(() => import('@/pages/Team').then((m) => ({ default: m.Team })));
const Reports = lazy(() => import('@/pages/Reports').then((m) => ({ default: m.Reports })));
const LeadAnalytics = lazy(() => import('@/pages/LeadAnalytics').then((m) => ({ default: m.LeadAnalytics })));
const Settings = lazy(() => import('@/pages/Settings').then((m) => ({ default: m.Settings })));
const AuditLogs = lazy(() => import('@/pages/AuditLogs').then((m) => ({ default: m.AuditLogs })));
const Login = lazy(() => import('@/pages/Login').then((m) => ({ default: m.Login })));
const NotFound = lazy(() => import('@/pages/NotFound').then((m) => ({ default: m.NotFound })));

function RouteFallback() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[50vh] p-8">
      <div className="relative flex items-center justify-center mb-3">
        <div className="w-9 h-9 rounded-full border-2 border-gold/20 border-t-gold animate-spin" />
        <span className="absolute w-2 h-2 rounded-full bg-gold animate-pulse" />
      </div>
      <span className="text-[11px] font-mono tracking-[0.2em] uppercase text-muted-text">
        Loading EUS CRM...
      </span>
    </div>
  );
}

// Error Boundary to catch runtime crashes and show a recovery UI instead of black screen
class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  handleReset = () => {
    // Clear all EUS storage keys to remove corrupted data
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('eus_'));
    keys.forEach((k) => localStorage.removeItem(k));
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0C0C0E',
          color: '#E6E1D8',
          fontFamily: 'Plus Jakarta Sans, Inter, system-ui, sans-serif',
          padding: '2rem',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#D4AF37', marginBottom: '0.5rem' }}>
            EUS Interior — App Error
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#9B9586', maxWidth: '500px', marginBottom: '1rem' }}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          <button
            onClick={this.handleReset}
            style={{
              padding: '0.75rem 2rem',
              background: '#D4AF37',
              color: '#0C0C0E',
              border: 'none',
              borderRadius: '12px',
              fontWeight: 700,
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
          >
            Clear Cache &amp; Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const theme = useUiStore((state) => state.theme);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (theme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  }, [theme]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <ProtectedRoute moduleName="dashboard">
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="leads"
                element={
                  <ProtectedRoute moduleName="leads">
                    <Leads />
                  </ProtectedRoute>
                }
              />
              <Route
                path="leads/:id"
                element={
                  <ProtectedRoute moduleName="leads">
                    <LeadDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="followups"
                element={
                  <ProtectedRoute moduleName="followups">
                    <FollowUps />
                  </ProtectedRoute>
                }
              />
              <Route
                path="calendar"
                element={
                  <ProtectedRoute moduleName="calendar">
                    <CalendarView />
                  </ProtectedRoute>
                }
              />
              <Route
                path="quotations"
                element={
                  <ProtectedRoute moduleName="quotations">
                    <Quotations />
                  </ProtectedRoute>
                }
              />
              <Route
                path="projects"
                element={
                  <ProtectedRoute moduleName="projects">
                    <Projects />
                  </ProtectedRoute>
                }
              />
              <Route
                path="team"
                element={
                  <ProtectedRoute moduleName="team">
                    <Team />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <ProtectedRoute moduleName="reports">
                    <Reports />
                  </ProtectedRoute>
                }
              />
              <Route
                path="lead-analytics"
                element={
                  <ProtectedRoute moduleName="lead-analytics">
                    <LeadAnalytics />
                  </ProtectedRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <ProtectedRoute moduleName="settings">
                    <Settings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="audit-logs"
                element={
                  <ProtectedRoute moduleName="audit-logs">
                    <AuditLogs />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
