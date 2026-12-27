import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { render, renderWithProviders, screen, waitFor } from '../../../test/render';
import esMessages from '../../../i18n/messages/es.json';
import { SignupForm } from './SignupForm';
import { useAuthStore } from '../../../store/auth-store';
import { ApiError, RateLimitError } from '../../../services/api-client';
import * as authService from '../../../services/auth-service';

vi.mock('../../../services/auth-service');

describe('SignupForm', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: null, user: null });
    vi.mocked(authService.signup).mockReset();
  });

  it('offers only patient and doctor as self-serve roles, never facility or admin', () => {
    renderWithProviders(<SignupForm />, { route: '/signup' });

    // PRD OQ-2: facility and admin accounts are invite-only — no
    // self-serve facility/admin signup should ever be offered here.
    expect(screen.getByRole('radio', { name: 'Patient' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Doctor' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /facility/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /admin/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
  });

  it('defaults to the patient role', () => {
    renderWithProviders(<SignupForm />, { route: '/signup' });
    expect(screen.getByRole('radio', { name: 'Patient' })).toBeChecked();
  });

  it('shows validation errors instead of submitting when fields are empty', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignupForm />, { route: '/signup' });

    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Full name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
    expect(authService.signup).not.toHaveBeenCalled();
  });

  it('maps server validation errors onto fields', async () => {
    vi.mocked(authService.signup).mockRejectedValue(
      new ApiError('Validation failed', 400, {
        details: [{ field: 'email', message: 'Email already registered' }],
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<SignupForm />, { route: '/signup' });

    await user.type(screen.getByLabelText(/full name/i), 'Jane');
    await user.type(screen.getByLabelText(/email/i), 'a@b.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() =>
      expect(screen.getByText('Email already registered')).toBeInTheDocument(),
    );
    expect(authService.signup).toHaveBeenCalledTimes(1);
    expect(vi.mocked(authService.signup).mock.calls[0][0]).toEqual({
      role: 'patient',
      fullName: 'Jane',
      email: 'a@b.com',
      password: 'password123',
    });
  });

  it('shows a lockout countdown and disables submit on 429', async () => {
    vi.mocked(authService.signup).mockRejectedValue(
      new RateLimitError('Too many attempts', 30),
    );
    const user = userEvent.setup();
    renderWithProviders(<SignupForm />, { route: '/signup' });

    await user.type(screen.getByLabelText(/full name/i), 'Jane');
    await user.type(screen.getByLabelText(/email/i), 'a@b.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    const notice = await screen.findByTestId('lockout-notice');
    expect(notice).toHaveTextContent('Too many attempts. Try again in 30 seconds.');
    expect(screen.getByRole('button', { name: /create account/i })).toBeDisabled();
  });

  it('shows Spanish validation errors for empty and invalid fields', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignupForm />, { route: '/signup', locale: 'es' });

    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('El nombre completo es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('El correo electrónico es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeInTheDocument();
    expect(authService.signup).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email/i), 'invalid-email');
    await user.type(screen.getByLabelText(/password/i), 'short');

    expect(await screen.findByText('Introduce una dirección de correo electrónico válida.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña debe tener al menos 8 caracteres.')).toBeInTheDocument();
  });

  it('re-renders visible validation errors when the locale switches', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <IntlProvider locale="en" defaultLocale="en" messages={{}} onError={() => undefined}>
        <SignupForm />
      </IntlProvider>,
      { route: '/signup' },
    );

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByText('Full name is required.')).toBeInTheDocument();

    rerender(
      <IntlProvider locale="es" defaultLocale="en" messages={esMessages} onError={() => undefined}>
        <SignupForm />
      </IntlProvider>,
    );

    expect(await screen.findByText('El nombre completo es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('El correo electrónico es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeInTheDocument();
  });
});
