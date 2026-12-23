import { useEffect, useMemo, useRef, useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { Button } from '../../../components/Button';
import { FormError } from '../../../components/FormError';
import { Spinner } from '../../../components/Spinner';
import { RoleSelect } from './RoleSelect';
import { FormField } from '../../../components/form/FormField';
import { PasswordField } from '../../../components/PasswordField';
import { useZodForm } from '../../../hooks/useZodForm';
import { mapServerErrors } from '../../../utils/form';
import { useSlowRequestHint } from '../../../hooks/useSlowRequestHint';
import { useT, type Translate } from '../../../i18n/useT';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { useSignup } from '../hooks/useSignup';
import { z } from 'zod';
import { ApiError, RateLimitError } from '../../../services/api-client';
import { useRetryAfterCountdown } from '../../../hooks/useRetryAfterCountdown';
import { LockoutNotice } from './LockoutNotice';
import type { SelfServeRole } from '../../../types/models';

function createSignupSchema(t: Translate) {
  return z.object({
    fullName: z
      .string()
      .trim()
      .min(1, t('auth.validation.fullNameRequired', 'Full name is required.')),
    email: z
      .string()
      .trim()
      .min(1, t('auth.validation.emailRequired', 'Email is required.'))
      .email(t('auth.validation.emailInvalid', 'Enter a valid email address.')),
    password: z
      .string()
      .min(1, t('auth.validation.passwordRequired', 'Password is required.'))
      .min(8, t('auth.validation.passwordMinLength', 'Password must be at least 8 characters.')),
  });
}

type SignupFormData = z.infer<ReturnType<typeof createSignupSchema>>;

export interface SignupFormProps {
  onSuccess?: () => void;
}

export function SignupForm({ onSuccess }: SignupFormProps) {
  const [role, setRole] = useState<SelfServeRole>('patient');
  const intl = useIntl();
  const t = useT();
  const signupSchema = useMemo(
    () =>
      createSignupSchema((id, defaultMessage, values) =>
        intl.formatMessage({ id, defaultMessage }, values),
      ),
    [intl],
  );
  const form = useZodForm(signupSchema, { fullName: '', email: '', password: '' });
  const signupMutation = useSignup();
  const lockout = useRetryAfterCountdown();
  const isSlow = useSlowRequestHint(signupMutation.isPending);
  const errorMessage = useErrorMessage();
  const [serverError, setServerError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const prevLocaleRef = useRef(intl.locale);
  const { errors } = form.formState;

  // Re-validate client-side errors when the locale switches so messages
  // already visible on screen update immediately without clearing server errors.
  useEffect(() => {
    if (prevLocaleRef.current === intl.locale) return;
    prevLocaleRef.current = intl.locale;
    const clientErrorFields = (Object.entries(form.formState.errors) as Array<[keyof SignupFormData, { type?: string } | undefined]>)
      .filter(([, err]) => err && err.type !== 'manual')
      .map(([field]) => field);
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields);
    }
  }, [intl.locale, form]);

  // Move focus to the first problem after a failed submit so keyboard and
  // screen-reader users do not have to hunt through the form.
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  async function onSubmit(data: SignupFormData) {
    setServerError(null);
    try {
      await signupMutation.mutateAsync({ role, ...data });
      lockout.reset();
      onSuccess?.();
    } catch (error) {
      // 429 lockout (issue #80): countdown + disabled submit, same as login.
      if (error instanceof RateLimitError) {
        lockout.start(error.retryAfterSeconds);
        return;
      }
      if (error instanceof ApiError) {
        const fieldErrors = mapServerErrors(error.body);
        if (Object.keys(fieldErrors).length > 0) {
          Object.entries(fieldErrors).forEach(([field, message]) => {
            form.setError(field as keyof SignupFormData, { message });
          });
          return;
        }
      }
      setServerError(errorMessage(error));
    }
  }

  return (
    <FormProvider {...form}>
      <form ref={formRef} onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FormError message={serverError} />
        {lockout.isLockedOut && <LockoutNotice secondsRemaining={lockout.secondsRemaining} />}
        {signupMutation.isPending && (
          <p className="srOnly" role="status">
            Creating your account. Please wait.
          </p>
        )}
        {isSlow && (
          <p className="slowHint" role="status">
            <Spinner size={14} />
            {t('auth.slowHint', 'Still working — the server may be waking up after being idle. This can take up to a minute.')}
          </p>
        )}
        <RoleSelect value={role} onChange={setRole} />
        <FormField name="fullName" label={t('auth.fullName', 'Full name')} autoComplete="name" />
        <FormField name="email" label={t('auth.email', 'Email')} type="email" autoComplete="email" />
        <PasswordField
          name="password"
          label={t('auth.password', 'Password')}
          autoComplete="new-password"
          hint={t('auth.passwordHint', 'At least 8 characters.')}
        />
        <Button type="submit" loading={signupMutation.isPending} disabled={lockout.isLockedOut}>
          {signupMutation.isPending ? t('auth.creatingAccount', 'Creating account…') : t('auth.createAccount', 'Create account')}
        </Button>
      </form>
    </FormProvider>
  );
}
