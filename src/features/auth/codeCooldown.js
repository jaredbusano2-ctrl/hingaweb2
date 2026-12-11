// Dec 2026 Phase 2: Supabase Auth sends one code a minute to an address (the hosted default for
// [auth.email] max_frequency; supabase/config.toml sets 1s locally so the e2e suite can sign in
// often). The code screens count that minute down on their send button instead of showing an
// error, and the journal shows the same count when it is opened right after log in (decision 3: it
// needs a code of its own). The send times are kept in memory only, never in browser storage
// (00 must-never 14): a reload forgets them, and Supabase Auth's own answer then starts the count
// again (emailCode.js).
import { useSyncExternalStore } from 'react';
import { tCount } from '../../copy/index.js';

export const RESEND_COOLDOWN_SECONDS = 60;

/** Copy key returned when Supabase Auth would not send yet: a code went out less than a minute ago. */
export const CODE_TOO_SOON = 'auth.code.tooSoon';

const allowedAt = new Map(); // email (lower case) -> when a new code may be asked for (ms)
const listeners = new Set();
let now = Date.now(); // read by the counts; moves on each tick, so a render always sees one value
let ticker = null;

const keyOf = (email) =>
  String(email ?? '')
    .trim()
    .toLowerCase();

function notify() {
  for (const listener of listeners) listener();
}

function tick() {
  now = Date.now();
  // Ticks only while a count is still running
  if (![...allowedAt.values()].some((at) => at > now)) {
    clearInterval(ticker);
    ticker = null;
  }
  notify();
}

/** Starts the count for an address: a code was just sent, or Supabase Auth said to wait `seconds`. */
export function markCodeSent(email, seconds = RESEND_COOLDOWN_SECONDS) {
  now = Date.now();
  allowedAt.set(keyOf(email), now + seconds * 1000);
  if (!ticker) ticker = setInterval(tick, 250);
  notify();
}

/** Whole seconds until a new code may be asked for; 0 when one may be asked for now. */
export function secondsUntilResend(email) {
  return Math.max(0, Math.ceil(((allowedAt.get(keyOf(email)) ?? 0) - now) / 1000));
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The count for an address, re-rendering as it runs down. */
export function useResendCountdown(email) {
  return useSyncExternalStore(subscribe, () => secondsUntilResend(email));
}

/** The text for a count: `${base}.one` for 1 second, `${base}.other` (with {seconds}) otherwise. */
export function countdownText(base, seconds) {
  return tCount(base, seconds, { seconds });
}

/** Tests only: forgets every count. */
export function resetCodeCooldowns() {
  allowedAt.clear();
  clearInterval(ticker);
  ticker = null;
  now = Date.now();
}
