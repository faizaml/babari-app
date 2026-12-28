import React, { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ToastProvider } from './components/MotionPrimitives';
import { AuthProvider, useAuth } from './context/AuthContext';
import ApprovalsPage from './pages/ApprovalsPage';
import AuditPage from './pages/AuditPage';
import DashboardPage from './pages/DashboardPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MobilePage from './pages/MobilePage';
import OnboardingPage from './pages/OnboardingPage';
import SettingsPage from './pages/SettingsPage';
import StorefrontPage from './pages/StorefrontPage';
import TracePage from './pages/TracePage';

const ROUTE_TITLES = {
  '/welcome': 'babari — Autonomous Profit & Cashflow Agent',
  '/login': 'Masuk | babari',
  '/onboarding': 'Setup Toko & Data | babari',
  '/settings': 'Profil & Keamanan | babari',
  '/': 'Command Center | babari',
  '/trace': 'Live Agent Trace | babari',
  '/approvals': 'Approval Gate | babari',
  '/storefront': 'Live Storefront | babari',
  '/audit': 'Webhook & Audit Log | babari',
  '/mobile': 'Mobile Companion PWA | babari',
};

function RouteTitleManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = ROUTE_TITLES[pathname] || 'babari — Connecting Value. Creating More.';
  }, [pathname]);
  return null;
}

function HomeGate() {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen babari-ambient-bg flex items-center justify-center p-6">
        <div className="babari-bento rounded-full px-6 py-3 text-sm font-semibold text-midnight-navy">
          Memuat babari...
        </div>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <LandingPage />;
  }
  if ((user?.sku_count ?? 0) === 0) {
    return <Navigate to="/onboarding" replace />;
  }
  return <DashboardPage />;
}

function ProtectedRoute({ children, allowEmptySkus = false }) {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen babari-ambient-bg flex items-center justify-center p-6">
        <div className="babari-bento rounded-full px-6 py-3 text-sm font-semibold text-midnight-navy">
          Memuat babari Command Center...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowEmptySkus && (user?.sku_count ?? 0) === 0) {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) return null;
  if (isAuthenticated) {
    return (
      <Navigate
        to={(user?.sku_count ?? 0) === 0 ? '/onboarding' : '/'}
        replace
      />
    );
  }
  return children;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <RouteTitleManager />
            <Routes>
              <Route path="/welcome" element={<LandingPage />} />
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute allowEmptySkus>
                    <OnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute allowEmptySkus>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/" element={<HomeGate />} />
              <Route
                path="/trace"
                element={
                  <ProtectedRoute>
                    <TracePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/approvals"
                element={
                  <ProtectedRoute>
                    <ApprovalsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/storefront"
                element={
                  <ProtectedRoute>
                    <StorefrontPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/audit"
                element={
                  <ProtectedRoute>
                    <AuditPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/mobile"
                element={
                  <ProtectedRoute>
                    <MobilePage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
