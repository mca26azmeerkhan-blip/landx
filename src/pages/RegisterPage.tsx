import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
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

export function RegisterPage() {
  const { isConfigured, signUp, resendSignupConfirmation } = useAuth();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setCanResend(false);

    if (fullName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password confirmation does not match.');
      return;
    }

    setSubmitting(true);
    const res = await signUp({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      setCanResend(res.code === 'user_already_exists');
      if (res.code === 'user_already_exists') {
        setSuccessMsg('This email already has an account. Sign in, or resend its confirmation if it is still unconfirmed.');
      }
      return;
    }

    setSuccessMsg(res.requiresEmailVerification ? `${res.message} Address: ${email.trim().toLowerCase()}` : res.message);
    setCanResend(Boolean(res.requiresEmailVerification));
    pushToast({ title: 'Registration created', description: res.message, variant: 'success' });
  };

  const handleResendConfirmation = async () => {
    setError(null);
    setResending(true);
    const res = await resendSignupConfirmation(email);
    setResending(false);
    if (res.ok) {
      setSuccessMsg(res.message);
      pushToast({ title: 'Confirmation email requested', description: res.message, variant: 'success' });
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="max-w-md mx-auto py-6 space-y-6">
      <SectionHeader
        title="Create LANDX Account"
        subtitle="All new registrations start with the buyer_investor role enforced by PostgreSQL triggers."
      />

      <Card className="border-info/35 bg-info/10">
        <CardContent className="flex items-start gap-2.5 text-xs text-text-secondary">
          <ShieldCheck className="h-4 w-4 text-info shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Role elevation to Property Owner or Builder requires post-signup verification &amp; admin approval. Users can never self-assign admin permissions.
          </span>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Register Account</CardTitle>
            <CardDescription>Default Role: buyer_investor</CardDescription>
          </div>
          <Badge variant="info">buyer_investor</Badge>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              autoComplete="name"
              placeholder="Azmeer Khan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />

            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              hint="Use this exact address for confirmation, sign-in, and the admin role grant. Check the domain spelling."
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Input
              label="Confirm Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            {error ? (
              <p role="alert" className="text-xs text-negative bg-negative/10 border border-negative/30 rounded-lg p-2.5">
                {error}
              </p>
            ) : null}

            {successMsg ? (
              <p role="status" className="text-xs text-positive bg-positive/10 border border-positive/30 rounded-lg p-2.5">
                {successMsg}
              </p>
            ) : null}

            {canResend ? (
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
              leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            >
              Create Account
            </Button>

            <p className="text-xs text-center text-text-secondary">
              Already registered?{' '}
              <Link to="/login" className="text-info hover:underline">
                Sign in →
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
