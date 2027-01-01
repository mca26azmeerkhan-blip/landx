import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { AdminDashboardPage } from '@/pages/AdminDashboardPage';
import { BuilderPortalPage } from '@/pages/BuilderPortalPage';
import { EnquiriesPage } from '@/pages/EnquiriesPage';
import { InvestmentCalculatorPage } from '@/pages/InvestmentCalculatorPage';
import { InvestmentIntelligencePage } from '@/pages/InvestmentIntelligencePage';
import { InvestorDashboardPage } from '@/pages/InvestorDashboardPage';
import { LocalityIntelligencePage } from '@/pages/LocalityIntelligencePage';
import { LoginPage } from '@/pages/LoginPage';
import { MapExplorerPage } from '@/pages/MapExplorerPage';
import { MarketDashboardPage } from '@/pages/MarketDashboardPage';
import { MarketOverviewPage } from '@/pages/MarketOverviewPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OwnerPortalPage } from '@/pages/OwnerPortalPage';
import { ProfileSettingsPage } from '@/pages/ProfileSettingsPage';
import { PropertyComparisonPage } from '@/pages/PropertyComparisonPage';
import { PropertyDetailsPage } from '@/pages/PropertyDetailsPage';
import { PropertyMarketplacePage } from '@/pages/PropertyMarketplacePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { WatchlistPage } from '@/pages/WatchlistPage';

export function AppRouter() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<MarketDashboardPage />} />
        <Route path="/market-overview" element={<MarketOverviewPage />} />
        <Route path="/localities" element={<LocalityIntelligencePage />} />
        <Route path="/localities/:slug" element={<LocalityIntelligencePage />} />
        <Route path="/marketplace" element={<PropertyMarketplacePage />} />
        <Route path="/properties" element={<PropertyDetailsPage />} />
        <Route path="/properties/:id" element={<PropertyDetailsPage />} />
        <Route path="/calculator" element={<InvestmentCalculatorPage />} />
        <Route path="/compare" element={<PropertyComparisonPage />} />
        <Route path="/intelligence" element={<InvestmentIntelligencePage />} />
        <Route path="/map" element={<MapExplorerPage />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          path="/owner"
          element={
            <ProtectedRoute requiredRoles={['owner', 'builder']} featureName="Seller & Inventory Portal">
              <OwnerPortalPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/builder"
          element={
            <ProtectedRoute requiredRoles={['builder']} featureName="Builder Portal">
              <BuilderPortalPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/investor"
          element={
            <ProtectedRoute featureName="Investor Dashboard">
              <InvestorDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/watchlist"
          element={
            <ProtectedRoute featureName="Watchlist">
              <WatchlistPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/enquiries"
          element={
            <ProtectedRoute featureName="Enquiries & Site Visits">
              <EnquiriesPage />
            </ProtectedRoute>
          }
        />
        <Route path="/settings" element={<ProfileSettingsPage />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requiredRoles={['admin']} featureName="Admin Dashboard">
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}
