import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabase.js';
import { clearJournalKey, lockJournal } from '../journalKey.js';
import { AuthContext } from './AuthContext.js';

const ANONYMOUS = Object.freeze({ kind: 'anonymous' });

/** Loads my_account() and the assurance level for a session. */
async function loadFor(session) {
  if (!session) return { account: ANONYMOUS, aal: null, loadError: false };
  const [acc, lvl] = await Promise.all([
    supabase.rpc('my_account'),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (acc.error || lvl.error) return { account: ANONYMOUS, aal: null, loadError: true };
  return {
    account: acc.data,
    aal: { current: lvl.data.currentLevel, next: lvl.data.nextLevel },
    loadError: false,
  };
}

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    status: 'loading',
    session: null,
    account: ANONYMOUS,
    aal: null,
    loadError: false,
  });
  const seq = useRef(0);
  // The signed-in account's kind, for signOut (a ref, so signOut keeps one identity)
  const kind = useRef(ANONYMOUS.kind);
  // While a sign-in page is checking WHO signed in, guards must not redirect (see RequireGuest).
  const [authBusy, setAuthBusy] = useState(false);
  // True while signOut() below waits for Supabase Auth: signOut() clears the state itself.
  const ownSignOut = useRef(false);

  const apply = useCallback(async (session) => {
    const mine = ++seq.current;
    const loaded = await loadFor(session);
    if (mine === seq.current) {
      kind.current = loaded.account?.kind;
      setState({ status: 'ready', session, ...loaded });
    }
    return loaded;
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) apply(data.session);
    });
    // Never await Supabase calls inside this callback (supabase-js can deadlock); defer instead.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return; // handled by getSession above
      // Dec 2026 decision 4: our own sign-out's event. signOut() clears the state together with
      // the move to the next screen; a second, separate clear here could reach a protected
      // screen's guard first and send the student to /login.
      if (event === 'SIGNED_OUT' && ownSignOut.current) return;
      setTimeout(() => {
        if (active) apply(session);
      }, 0);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [apply]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return apply(data.session);
  }, [apply]);

  /**
   * then (optional): the move to the next screen, e.g. () => navigate('/', { replace: true }).
   * Dec 2026 decision 4: the order is journal_lock(), Supabase sign-out, then the state clear and
   * `then` together, in one React transition. The current screen stays up until the next one is
   * ready, so no guard sees a signed-out user on a protected screen (no /login detour) and no
   * screen renders without its account (no error, no flash). Without `then` (the sign-in pages,
   * the staff idle timeout) the state clears at once, as before.
   */
  const signOut = useCallback(async ({ then } = {}) => {
    // Dec 2026 Phase 2 (decision 3): a student's log-out locks the journal first, while the session
    // can still call journal_lock(). lockJournal() never throws and gives up after a few seconds, so
    // the sign-out below always happens.
    if (kind.current === 'student') await lockJournal();
    else clearJournalKey();
    ownSignOut.current = true;
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } finally {
      ownSignOut.current = false;
    }
    seq.current += 1;
    kind.current = ANONYMOUS.kind;
    const clear = () =>
      setState({ status: 'ready', session: null, account: ANONYMOUS, aal: null, loadError: false });
    if (!then) {
      clear();
      return;
    }
    startTransition(() => {
      clear();
      then();
    });
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, signOut, authBusy, setAuthBusy }),
    [state, refresh, signOut, authBusy],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
