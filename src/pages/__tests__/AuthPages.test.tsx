import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';

const mocks = vi.hoisted(() => ({
  auth: {
    isConfigured: true,
    authUser: null as { email: string } | null,
    signIn: vi.fn(),
    signUp: vi.fn(),
    resendSignupConfirmation: vi.fn(),
  },
  pushToast: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ pushToast: mocks.pushToast }) }));

describe('auth pages', () => {
  beforeEach(() => {
    mocks.auth.authUser = null;
    mocks.auth.signIn.mockReset();
    mocks.auth.signUp.mockReset();
    mocks.auth.resendSignupConfirmation.mockReset();
    mocks.pushToast.mockReset();
  });

  it('offers resend confirmation after an unconfirmed login and uses the entered email', async () => {
    const user = userEvent.setup();
    mocks.auth.signIn.mockResolvedValue({
      ok: false,
      code: 'email_not_confirmed',
      message: 'Confirm your email first.',
    });
    mocks.auth.resendSignupConfirmation.mockResolvedValue({
      ok: true,
      message: 'Confirmation email requested.',
    });

    render(<MemoryRouter><LoginPage /></MemoryRouter>);
    await user.type(screen.getByLabelText('Email Address'), 'Owner@Example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    const resend = await screen.findByRole('button', { name: 'Resend confirmation email' });
    await user.click(resend);

    expect(mocks.auth.signIn).toHaveBeenCalledWith({ email: 'Owner@Example.com', password: 'test-password' });
    expect(mocks.auth.resendSignupConfirmation).toHaveBeenCalledWith('Owner@Example.com');
    expect(await screen.findByRole('status')).toHaveTextContent('Confirmation email requested.');
  });

  it('explains the registration recovery path after invalid credentials', async () => {
    const user = userEvent.setup();
    mocks.auth.signIn.mockResolvedValue({
      ok: false,
      code: 'invalid_credentials',
      message: 'If signup was rate-limited, check Auth Users before trying again.',
    });

    render(<MemoryRouter><LoginPage /></MemoryRouter>);
    await user.type(screen.getByLabelText('Email Address'), 'owner@example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('check Auth Users');
  });

  it('shows the exact normalized registration address and lets the user resend confirmation', async () => {
    const user = userEvent.setup();
    mocks.auth.signUp.mockResolvedValue({
      ok: true,
      requiresEmailVerification: true,
      message: 'Check your email to confirm the account.',
    });
    mocks.auth.resendSignupConfirmation.mockResolvedValue({ ok: true, message: 'Confirmation email requested.' });

    render(<MemoryRouter><RegisterPage /></MemoryRouter>);
    await user.type(screen.getByLabelText('Full Name'), 'Test User');
    await user.type(screen.getByLabelText('Email Address'), 'Owner@Example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.type(screen.getByLabelText('Confirm Password'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Address: owner@example.com');
    expect(mocks.auth.signUp).toHaveBeenCalledWith({
      fullName: 'Test User',
      email: 'owner@example.com',
      password: 'test-password',
    });

    await user.click(screen.getByRole('button', { name: 'Resend confirmation email' }));
    await waitFor(() => expect(mocks.auth.resendSignupConfirmation).toHaveBeenCalledWith('Owner@Example.com'));
  });
});
