// Fig 8 · requirement 2.1.5.1.1 · D-01 (section and adviser added) · D-32
// Phase 12 (1.3.2.6): no password. The student fills in the form, then enters the 6-digit code we
// email them; the account is created from the form (tg_handle_new_user reads the metadata).
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Lock } from 'lucide-react';
import { t } from '../../copy/index.js';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth/useAuth.js';
import { homePathFor } from '../../lib/auth/homePath.js';
import { Button, Chip, Field, Select, TextInput } from '../../components/ui/index.js';
import { AuthCard, AuthLogo, FormMessage } from './AuthCard.jsx';
import { EmailCodeForm } from './EmailCodeForm.jsx';
import { sendSignupCode, verifyEmailCode } from './emailCode.js';
import { CODE_TOO_SOON } from './codeCooldown.js';
import { registerSchema } from './schemas.js';
import { FIELD_MAX } from '../../config/field-sizes.js';
import { useForm } from './useForm.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { focusFirstError } from '../../lib/focusFirstError.js';

export function RegisterPage() {
  const navigate = useNavigate();
  const { refresh, signOut, setAuthBusy } = useAuth();
  const { bind, errors, validate } = useForm({
    fullName: '',
    email: '',
    gradeLevel: '',
    section: '',
    classAdviser: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  // The address the code went to, and the metadata it was sent with (used again by "Send a new code")
  const [sent, setSent] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const v = validate(registerSchema);
    if (!v) {
      focusFirstError(e.currentTarget);
      return;
    }
    const data = {
      account_type: 'student',
      full_name: v.fullName,
      grade_level: Number(v.gradeLevel),
      section: v.section,
      class_adviser: v.classAdviser,
    };
    setSubmitting(true);
    const errorKey = await sendSignupCode(v.email, data);
    setSubmitting(false);
    // CODE_TOO_SOON: a code went to this address less than a minute ago. It still works, so the code
    // step opens and its button counts down to the next one.
    if (errorKey && errorKey !== CODE_TOO_SOON) {
      setFormError(t(errorKey));
      return;
    }
    // Same next step whether or not the address already has an account (no account enumeration).
    setSent({ email: v.email, data });
  };

  const onSubmitCode = async (code) => {
    setAuthBusy(true);
    try {
      const codeError = await verifyEmailCode(sent.email, code);
      if (codeError) return codeError;
      // An address that already belonged to a staff account signs in as that account: refuse it here.
      const { data: account, error } = await supabase.rpc('my_account');
      if (error || account?.kind !== 'student') {
        await signOut();
        setSent(null);
        setFormError(t(error ? 'auth.errors.generic' : 'auth.errors.staffOnStudentPage'));
        return null;
      }
      const loaded = await refresh();
      navigate(homePathFor(loaded.account, loaded.aal), { replace: true });
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  usePageTitle(sent ? t('auth.code.title') : t('auth.register.title'));

  if (sent) {
    return (
      <AuthCard>
        <h1 className="text-[28px] font-semibold text-ink">{t('auth.code.title')}</h1>
        <p className="mt-3 mb-4 text-base text-ink">{t('auth.code.lead', { email: sent.email })}</p>
        <EmailCodeForm
          email={sent.email}
          submitLabel={t('auth.register.codeSubmit')}
          onSubmitCode={onSubmitCode}
          onResend={() => sendSignupCode(sent.email, sent.data)}
          onBack={() => setSent(null)}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard
      above={
        <div className="flex justify-end">
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center gap-2 text-[15px] text-ink"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('auth.register.backToLogin')}
          </Link>
        </div>
      }
      below={
        <p className="flex items-center gap-2 rounded-card bg-blush px-4 py-3 text-[13px] text-ink">
          <Lock aria-hidden="true" className="size-4 shrink-0" />
          {t('auth.register.trust')}
        </p>
      }
    >
      <AuthLogo />
      <Chip tone="strong">{t('auth.register.step')}</Chip>
      <h1 className="mt-4 text-[28px] font-semibold leading-9 text-ink">
        {t('auth.register.title')}
      </h1>
      <p className="mt-2 text-base text-ink-muted">{t('auth.register.lead')}</p>
      <form noValidate onSubmit={onSubmit} className="mt-4 flex flex-col gap-4">
        <FormMessage>{formError}</FormMessage>
        <Field
          id="fullName"
          label={t('auth.register.fullName')}
          error={errors.fullName && t(errors.fullName)}
        >
          <TextInput
            autoComplete="name"
            maxLength={FIELD_MAX.fullName}
            placeholder={t('auth.register.fullNamePlaceholder')}
            {...bind('fullName')}
          />
        </Field>
        <Field id="email" label={t('auth.register.email')} error={errors.email && t(errors.email)}>
          <TextInput
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={FIELD_MAX.email}
            placeholder={t('auth.register.emailPlaceholder')}
            {...bind('email')}
          />
        </Field>
        <Field
          id="gradeLevel"
          label={t('auth.register.gradeLevel')}
          error={errors.gradeLevel && t(errors.gradeLevel)}
        >
          <Select
            placeholder={t('auth.register.gradePlaceholder')}
            options={[
              { value: '11', label: t('auth.register.grade11') },
              { value: '12', label: t('auth.register.grade12') },
            ]}
            {...bind('gradeLevel')}
          />
        </Field>
        <Field
          id="section"
          label={t('auth.register.section')}
          error={errors.section && t(errors.section)}
        >
          <TextInput autoComplete="off" maxLength={FIELD_MAX.section} {...bind('section')} />
        </Field>
        <Field
          id="classAdviser"
          label={t('auth.register.adviser')}
          hint={t('auth.register.adviserHint')}
          error={errors.classAdviser && t(errors.classAdviser)}
        >
          <TextInput
            autoComplete="off"
            maxLength={FIELD_MAX.classAdviser}
            {...bind('classAdviser')}
          />
        </Field>
        <p className="text-[14px] text-ink-muted">{t('auth.register.codeHint')}</p>
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          {t('auth.register.submit')}
        </Button>
        <p className="text-[14px] text-ink-muted">{t('auth.register.next')}</p>
      </form>
      <p className="mt-4 text-[15px] text-ink">
        {t('auth.register.haveAccount')}{' '}
        <Link to="/login" className="font-semibold underline">
          {t('auth.register.login')}
        </Link>
      </p>
    </AuthCard>
  );
}
