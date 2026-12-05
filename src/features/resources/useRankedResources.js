// The ranked guides for the signed-in student, from the rank-resources Edge Function (Equation 2,
// content-based filtering). One call, shared by /resources, the screen after a check-in, and the
// student home row (user request 2026-10-13, ui-cbf-visible). The function returns the order and
// each guide's area only: no similarity number and no vector ever reaches the browser.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';

/**
 * @param {{ enabled?: boolean }} [options]  enabled: false skips the call (e.g. a visitor who is
 *   not a student) and reports status 'off'.
 * basis 'general' (Phase 13): the latest check-in was "doing well" (mood only), so the published
 * guides come A to Z, not matched.
 * @returns {{ status: 'off'|'loading'|'error'|'ready',
 *   basis: 'latest_checkin'|'general'|'none'|null,
 *   resources: {id:string,title:string,url:string,area:string}[], retry: () => void }}
 */
export function useRankedResources({ enabled = true } = {}) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({
    attempt: -1,
    status: 'loading',
    basis: null,
    resources: [],
  });

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    supabase.functions.invoke('rank-resources', { body: {} }).then(({ data, error }) => {
      if (!active) return;
      if (error || !data || !Array.isArray(data.resources)) {
        setState({ attempt, status: 'error', basis: null, resources: [] });
      } else {
        setState({ attempt, status: 'ready', basis: data.basis, resources: data.resources });
      }
    });
    return () => {
      active = false;
    };
  }, [attempt, enabled]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  if (!enabled) return { status: 'off', basis: null, resources: [], retry };
  const status = state.attempt === attempt ? state.status : 'loading';
  return { status, basis: state.basis, resources: state.resources, retry };
}

/** Owner-only record that this student opened a guide (Table 20). Fire and forget. */
export function recordResourceView(owner, resource) {
  supabase
    .from('resource_views')
    .insert({ student_id: owner, resource_id: resource.id })
    .then(({ error }) => {
      if (error && import.meta.env.DEV) console.error('resource_views insert failed');
    });
}
