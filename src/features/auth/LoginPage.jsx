// Fig 9 · student log in. Phase 12 (1.3.2.6): no password; the student enters their email, then the
// 6-digit code we email them. Staff accounts are refused here and pointed to the staff portal; a link
// to the staff sign-in is also always shown under the form (user request).
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowLeft, KeyRound, Shield } from 'lucide-react';
import { t } from '../../copy/index.js';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth/useAuth.js';
import { homePathFor } from '../../lib/auth/homePath.js';
import { Button, Chip, Field, TextInput } from '../../components/ui/index.js';
import { AuthCard, AuthLogo, FormMessage } from './AuthCard.jsx';
import { EmailCodeForm } from './EmailCodeForm.jsx';
import { sendLoginCode, verifyEmailCode } from './emailCode.js';
import { CODE_TOO_SOON } from './codeCooldown.js';
import { loginSchema } from './schemas.js';
import { FIELD_MAX } from '../../config/field-sizes.js';
import { useForm } from './useForm.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { focusFirstError } from '../../lib/focusFirstError.js';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refresh, signOut, setAuthBusy } = useAuth();
  const { bind, errors, validate } = useForm({ email: '' });
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState(null);
  const [sentTo, setSentTo] = useState('');
  usePageTitle(sentTo ? t('auth.code.title') : t('auth.login.title'));

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const v = validate(loginSchema);
    if (!v) {
      focusFirstError(e.currentTarget);
      return;
    }
    setSending(true);
    const errorKey = await sendLoginCode(v.email);
    setSending(false);
    // CODE_TOO_SOON: a code went to this address less than a minute ago (before a reload, say). It
    // still works, so the code step opens and its button counts down to the next one.
    if (errorKey && errorKey !== CODE_TOO_SOON) {
      setFormError({ key: errorKey });
      return;
    }
    setSentTo(v.email);
  };

  /** Signs out and goes back to the email step with a message (staff, or not a student). */
  const refuse = async (error) => {
    await signOut();
    setSentTo('');
    setFormError(error);
  };

  const onSubmitCode = async (code) => {
    setAuthBusy(true);
    try {
      const codeError = await verifyEmailCode(sentTo, code);
      if (codeError) return codeError;
      const { data: account, error: accError } = await supabase.rpc('my_account');
      if (accError) {
        await signOut();
        return 'auth.errors.generic';
      }
      // Awaited inside the try: the guards must stay paused (authBusy) until the sign-out is done,
      // or they would briefly send the staff session to its own sign-in step.
      if (account.kind === 'guidance' || account.kind === 'administrator') {
        await refuse({ key: 'auth.errors.staffOnStudentPage', staffLink: true });
        return null;
      }
      if (account.kind !== 'student') {
        await refuse({ key: 'auth.errors.notStudent' });
        return null;
      }
      const loaded = await refresh();
      navigate(location.state?.from ?? homePathFor(loaded.account, loaded.aal), { replace: true });
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <AuthCard
      above={
        <div className="flex items-center justify-between">
          <Chip>
            <span aria-hidden="true" className="size-2 rounded-full bg-ink" />
            {t('auth.login.chip')}
          </Chip>
          <Link to="/" className="inline-flex min-h-11 items-center gap-1 text-[14px] text-ink">
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('auth.login.backHome')}
          </Link>
        </div>
      }
      below={
        <Link
          to="/help"
          className="mx-auto inline-flex min-h-11 items-center gap-2 text-[15px] text-ink"
        >
          <Shield aria-hidden="true" className="size-4" />
          {t('auth.login.needHelp')}
        </Link>
      }
    >
      <AuthLogo />
      {sentTo ? (
        <>
          <h1 className="text-[28px] font-semibold leading-9 text-ink">{t('auth.code.title')}</h1>
          <p className="mt-2 mb-4 text-base text-ink-muted">
            {t('auth.code.lead', { email: sentTo })}
          </p>
          <EmailCodeForm
            email={sentTo}
            submitLabel={t('auth.login.submit')}
            onSubmitCode={onSubmitCode}
            onResend={() => sendLoginCode(sentTo)}
            onBack={() => setSentTo('')}
          />
        </>
      ) : (
        <>
          <h1 className="text-[28px] font-semibold leading-9 text-ink">{t('auth.login.title')}</h1>
          <p className="mt-2 text-base text-ink-muted">{t('auth.login.lead')}</p>
          <form noValidate onSubmit={onSubmit} className="mt-4 flex flex-col gap-4">
            <FormMessage>
              {formError && (
                <>
                  {t(formError.key)}
                  {formError.staffLink && (
                    <>
                      {' '}
                      <Link to="/staff/login" className="font-semibold underline">
                        {t('auth.errors.staffPortalLink')}
                      </Link>
                    </>
                  )}
                </>
              )}
            </FormMessage>
            <Field
              id="email"
              label={t('auth.login.email')}
              hint={t('auth.login.codeHint')}
              error={errors.email && t(errors.email)}
            >
              <TextInput
                type="email"
                autoComplete="email"
                inputMode="email"
                maxLength={FIELD_MAX.email}
                {...bind('email')}
              />
            </Field>
            <Button type="submit" size="lg" loading={sending} className="w-full">
              {t('auth.login.send')}
            </Button>
          </form>
        </>
      )}
      <hr className="my-6 border-line" />
      <p className="text-[15px] text-ink-muted">
        {t('auth.login.newHere')}{' '}
        <Link to="/register" className="font-semibold text-ink underline">
          {t('auth.login.create')}
        </Link>
      </p>
      {/* Staff who arrive here from the landing page's "Log in" can go straight to their own sign-in
          (user request). The staff portal and its second factor are unchanged. */}
      <Link
        to="/staff/login"
        className="mt-2 flex min-h-11 w-fit items-center gap-2 text-[15px] font-semibold text-ink underline"
      >
        <KeyRound aria-hidden="true" className="size-4" />
        {t('staff.login.title')}
      </Link>
    </AuthCard>
  );
}
