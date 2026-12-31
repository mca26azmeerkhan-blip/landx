import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, MailCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  SectionHeader,
} from '@/components/common';

export function LoginPage() {
  const { isConfigured, signIn, resendSignupConfirmation, authUser } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [status, setStatus] = useState<string | null>(
    new URLSearchParams(location.search).get('confirmed') === '1'
      ? 'Email confirmed. Sign in with the same email and password you used to register.'
      : null
  );
  const [emailUnconfirmed, setEmailUnconfirmed] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/investor';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setEmailUnconfirmed(false);

    if (!email.trim() || !password) {
      setError('Enter both your registered email address and password.');
      return;
    }

    setSubmitting(true);
    const res = await signIn({ email: email.trim(), password });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      setEmailUnconfirmed(res.code === 'email_not_confirmed');
      return;
    }

    pushToast({ title: 'Signed in to LANDX', variant: 'success' });
    navigate(redirectTo, { replace: true });
  };

  const handleResendConfirmation = async () => {
    setError(null);
    setStatus(null);
    setResending(true);
    const result = await resendSignupConfirmation(email);
    setResending(false);
    if (result.ok) setStatus(result.message);
    else setError(result.message);
  };

  return (
    <div className="max-w-md mx-auto py-6 space-y-6">
      <SectionHeader
        title="Sign In to LANDX"
        subtitle="Access your investor watchlist, property enquiries, and verified seller/admin portals."
      />

      {!isConfigured ? (
        <Card className="border-warning/40 bg-warning/10">
          <CardContent className="text-xs text-text-secondary space-y-2">
            <p className="font-semibold text-text-primary">Supabase Credentials Not Configured</p>
            <p>
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (or{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>) in <code>.env.local</code> to enable real login.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {authUser ? (
        <Card>
          <CardHeader>
            <CardTitle>Already Signed In</CardTitle>
            <Badge variant="positive">{authUser.email}</Badge>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Link to="/investor">
              <Button variant="primary" size="sm">Open Investor Dashboard</Button>
            </Link>
            <Link to="/settings">
              <Button variant="outline" size="sm">Account Settings</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Terminal Account Login</CardTitle>
              <CardDescription>Protected by Supabase Auth &amp; PostgreSQL RLS.</CardDescription>
            </div>
            <KeyRound className="h-4 w-4 text-positive" aria-hidden="true" />
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="investor@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Input
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              {error ? (
                <p role="alert" className="text-xs text-negative bg-negative/10 border border-negative/30 rounded-lg p-2.5">
                  {error}
                </p>
              ) : null}

              {status ? (
                <p role="status" className="text-xs text-positive bg-positive/10 border border-positive/30 rounded-lg p-2.5">
                  {status}
                </p>
              ) : null}

              {emailUnconfirmed ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  loading={resending}
                  disabled={!isConfigured || !email.trim()}
                  leftIcon={<MailCheck className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => void handleResendConfirmation()}
                >
                  Resend confirmation email
                </Button>
              ) : null}

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                loading={submitting}
                disabled={!isConfigured}
                leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
              >
                Sign In
              </Button>

              <div className="flex items-center justify-between text-xs pt-1">
                <Link to="/reset-password" className="text-info hover:underline">
                  Forgot password?
                </Link>
                <Link to="/register" className="text-text-secondary hover:text-text-primary">
                  Create account →
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
