import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types/auth';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/common';

export interface ProtectedRouteProps {
  children: ReactNode;
  requiredRoles?: UserRole[];
  featureName: string;
}

/**
 * Protects private routes and elevated seller/admin portals.
 * Never relies solely on UI routing for security — PostgreSQL RLS & SECURITY DEFINER RPCs
 * enforce identical checks on every server read/write.
 */
export function ProtectedRoute({
  children,
  requiredRoles,
  featureName,
}: ProtectedRouteProps) {
  const location = useLocation();
  const { isConfigured, loading, authUser, roles, hasRole } = useAuth();

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-xs text-text-secondary">
          Verifying authentication session &amp; role claims…
        </CardContent>
      </Card>
    );
  }

  if (!isConfigured) {
    return (
      <div className="space-y-4">
        <Card className="border-warning/35 bg-warning/10">
          <CardHeader>
            <div>
              <CardTitle>
                {requiredRoles?.includes('admin')
                  ? 'Live Admin Access Unavailable'
                  : `${featureName} — Supabase Connection Required for Live Persistence`}
              </CardTitle>
              <CardDescription>
                {requiredRoles?.includes('admin')
                  ? 'The admin console only opens with a configured Supabase project and a server-verified admin session. Local preview data cannot be approved or published.'
                  : 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) in .env.local to authenticate real users and persist database records.'}
              </CardDescription>
            </div>
            <Badge variant="warning">
              {requiredRoles?.includes('admin') ? 'LIVE AUTH REQUIRED' : 'SUPABASE NOT CONFIGURED'}
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-xs">
            <Link to="/settings">
              <Button size="sm" variant="primary">View Setup &amp; Diagnostics</Button>
            </Link>
            <Link to="/login">
              <Button size="sm" variant="outline">Open Login Screen</Button>
            </Link>
          </CardContent>
        </Card>
        {!requiredRoles?.includes('admin') ? children : null}
      </div>
    );
  }

  if (!authUser) {
    return (
      <Card className="max-w-xl mx-auto my-8">
        <CardHeader>
          <div>
            <CardTitle>Authentication Required — {featureName}</CardTitle>
            <CardDescription>
              Sign in with your LANDX account to access protected workspace records and submit authenticated requests.
            </CardDescription>
          </div>
          <Lock className="h-5 w-5 text-info" aria-hidden="true" />
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link to="/login" state={{ from: location.pathname }}>
            <Button variant="primary" size="sm">Sign In</Button>
          </Link>
          <Link to="/register">
            <Button variant="outline" size="sm">Create Account</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (requiredRoles && requiredRoles.length > 0) {
    const allowed = requiredRoles.some((r) => hasRole(r)) || hasRole('admin');
    if (!allowed) {
      return (
        <div className="space-y-4">
          <Card className="border-negative/40 bg-negative/10">
            <CardHeader>
              <div>
                <CardTitle>Restricted Access — {featureName}</CardTitle>
                <CardDescription>
                  Your authenticated role(s): {roles.join(', ')}. Access requires server-verified role:{' '}
                  {requiredRoles.join(' or ')}.
                </CardDescription>
              </div>
              <ShieldAlert className="h-5 w-5 text-negative" aria-hidden="true" />
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
              <p className="w-full">
                New accounts default to <code>buyer_investor</code>. Submit an Owner or Builder verification request below (or on Profile &amp; Settings); Admin privileges cannot be self-requested.
              </p>
              <Link to="/settings">
                <Button size="sm" variant="secondary">Manage Verification Requests</Button>
              </Link>
            </CardContent>
          </Card>
          {/* For Owner & Builder portals, allow unapproved authenticated buyers to view the role-request panel */}
          {(requiredRoles.includes('owner') || requiredRoles.includes('builder')) ? children : null}
        </div>
      );
    }
  }

  return <>{children}</>;
}
