type ErrorLike = {
  code?: string | null;
  message?: string | null;
  status?: number;
};

const AUTH_ERROR_KEYS: Record<string, string> = {
  invalid_credentials: 'auth.errors.invalidCredentials',
  invalid_grant: 'auth.errors.invalidCredentials',
  email_not_confirmed: 'auth.errors.emailNotConfirmed',
  user_already_exists: 'auth.errors.userExists',
  email_exists: 'auth.errors.userExists',
  weak_password: 'auth.errors.weakPassword',
  over_email_send_rate_limit: 'auth.errors.rateLimit',
  over_request_rate_limit: 'auth.errors.rateLimit',
  validation_failed: 'auth.errors.generic',
  invalid_email: 'auth.errors.invalidEmail',
  email_address_invalid: 'auth.errors.invalidEmail',
  signup_disabled: 'auth.errors.generic',
};

export function authErrorKey(error: ErrorLike | null | undefined): string {
  if (!error) return 'auth.errors.generic';

  if (error.code && AUTH_ERROR_KEYS[error.code]) {
    return AUTH_ERROR_KEYS[error.code];
  }

  const message = (error.message ?? '').toLowerCase();
  if (message.includes('invalid login credentials')) return 'auth.errors.invalidCredentials';
  if (message.includes('email not confirmed')) return 'auth.errors.emailNotConfirmed';
  if (message.includes('already registered')) return 'auth.errors.userExists';
  if (message.includes('password should be at least')) return 'auth.errors.weakPassword';
  if (message.includes('rate limit')) return 'auth.errors.rateLimit';
  if (message.includes('fetch') || message.includes('network')) return 'errors.network';

  return 'auth.errors.generic';
}

const ONBOARDING_ERROR_KEYS: Record<string, string> = {
  age_restricted: 'onboarding.errors.age',
  health_consent_required: 'onboarding.errors.consent',
  profile_not_found: 'onboarding.errors.save',
  not_authenticated: 'onboarding.errors.save',
};

export function onboardingErrorKey(error: ErrorLike | null | undefined): string {
  if (!error) return 'onboarding.errors.save';
  const message = error.message ?? '';
  for (const [needle, key] of Object.entries(ONBOARDING_ERROR_KEYS)) {
    if (message.includes(needle)) return key;
  }
  return 'onboarding.errors.save';
}
