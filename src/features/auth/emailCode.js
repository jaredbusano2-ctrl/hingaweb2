// Phase 12 (1.3.2.6): students sign in with a 6-digit code sent to their email (Supabase Auth email
// OTP; the code-only templates are in supabase/templates/). Each helper returns a copy key on
// failure, or null. Dec 2026 Phase 2: each code sent starts the one-minute count (codeCooldown.js).
import { supabase } from '../../lib/supabase.js';
import { authErrorKey } from '../../lib/auth/errors.js';
import { CODE_TOO_SOON, markCodeSent } from './codeCooldown.js';

/**
 * Supabase Auth refuses a second code to an address within the minute (429) and says how many
 * seconds are left ("...you can only request this after 42 seconds."). That starts the count on
 * screen instead of an error. Its hourly limit for the whole project also answers 429, without the
 * seconds: that one keeps the "Too many attempts" message. (This reads Supabase Auth's own error
 * text, never anything a student wrote.)
 */
function tooSoon(email, error) {
  const seconds = /after (\d+) seconds?/.exec(error?.message ?? '')?.[1];
  if (error?.status !== 429 || seconds === undefined) return null;
  markCodeSent(email, Number(seconds));
  return CODE_TOO_SOON;
}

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
  if (error && error.code !== 'otp_disabled') return tooSoon(email, error) ?? authErrorKey(error);
  markCodeSent(email);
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
  if (error) return tooSoon(email, error) ?? authErrorKey(error);
  markCodeSent(email);
  return null;
}

/** Checks the code. On success the new session (with a fresh "otp" in its amr claim) is stored. */
export async function verifyEmailCode(email, code) {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  return error ? authErrorKey(error) : null;
}
