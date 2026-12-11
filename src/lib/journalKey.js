// Dec 2026 Phase 2 (decision 3): the key journal_unlock() returns, kept in this tab's memory only,
// never in browser storage (00 must-never 14). Closing or reloading the tab forgets it, and that
// locks the journal; the database keeps only the key's SHA-256. Logging out locks it on the server
// too (lockJournal, called by AuthProvider's signOut before Supabase Auth signs out).
import { supabase } from './supabase.js';

/** How long a log-out waits for journal_lock() before signing out anyway. */
export const LOCK_TIMEOUT_MS = 3000;

let key = null;

export function getJournalKey() {
  return key;
}

export function setJournalKey(value) {
  key = value;
}

export function clearJournalKey() {
  key = null;
}

/**
 * Forgets this tab's key and asks the database to lock the journal (journal_lock()). Never throws,
 * and gives up after LOCK_TIMEOUT_MS: a failed or slow call must not hold up the sign-out, and the
 * unlock window still ends on its own.
 */
export async function lockJournal() {
  clearJournalKey();
  let timer;
  try {
    await Promise.race([
      supabase.rpc('journal_lock'),
      new Promise((resolve) => {
        timer = setTimeout(resolve, LOCK_TIMEOUT_MS);
      }),
    ]);
  } catch {
    // The sign-out goes ahead (see above)
  } finally {
    clearTimeout(timer);
  }
}
