// Phase 12 (1.3.2.6): students sign in with a 6-digit code sent to their email (Supabase Auth email
// OTP; the code-only templates are in supabase/templates/). Each helper returns a copy key on
// failure, or null.
import { supabase } from '../../lib/supabase.js';
import { authErrorKey } from '../../lib/auth/errors.js';

/**
 * Sends a log-in code to an existing account (shouldCreateUser: false). For any other address
 * Supabase Auth answers otp_disabled; that is treated as sent, so no screen ever tells whether an
 * address has an account.
 */
export async function sendLoginCode(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (error && error.code !== 'otp_disabled') return authErrorKey(error);
  return null;
}

/**
 * Sends a sign-up code. A new address becomes a student account from the metadata (the
 * tg_handle_new_user trigger reads it); an address that already has an account just gets a log-in
 * code, so the answer is the same either way.
 */
export async function sendSignupCode(email, data) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, data },
  });
  return error ? authErrorKey(error) : null;
}

/** Checks the code. On success the new session (with a fresh "otp" in its amr claim) is stored. */
export async function verifyEmailCode(email, code) {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  return error ? authErrorKey(error) : null;
}
