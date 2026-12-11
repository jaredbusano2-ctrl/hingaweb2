// Phase 12 (1.3.2.6) · the 6-digit code from the email. Shared by the student log in, sign up, and
// the journal. The caller checks the code (verifyOtp) and sends a new one; this form only collects it.
// Dec 2026 Phase 2: "Send a new code" counts down the minute after each code (codeCooldown.js).
import { useEffect, useRef, useState } from 'react';
import { t } from '../../copy/index.js';
import { Button, Field, TextInput } from '../../components/ui/index.js';
import { FormMessage } from './AuthCard.jsx';
import { CODE_TOO_SOON, countdownText, useResendCountdown } from './codeCooldown.js';
import { emailCodeSchema } from './schemas.js';
import { useForm } from './useForm.js';
import { focusFirstError } from '../../lib/focusFirstError.js';

/**
 * @param {object} props
 * @param {string} props.email  where the code went (its one-minute count is shown on the button)
 * @param {(code: string) => Promise<string|null>} props.onSubmitCode  returns a copy key to show, or null
 * @param {() => Promise<string|null>} props.onResend  sends a new code; returns a copy key on failure
 * @param {string} props.submitLabel
 * @param {() => void} [props.onBack]  leaves the code step ("Use a different email" by default)
 * @param {string} [props.backLabel]
 */
export function EmailCodeForm({
  email,
  onSubmitCode,
  onResend,
  submitLabel,
  onBack = null,
  backLabel = t('auth.code.changeEmail'),
}) {
  const { bind, errors, validate, setValues } = useForm({ code: '' });
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const wait = useResendCountdown(email);
  const input = useRef(null);

  // The code field takes focus when this step opens, so the student can type the code at once.
  useEffect(() => {
    input.current?.focus();
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setFormError('');
    setNotice('');
    const v = validate(emailCodeSchema);
    if (!v) {
      focusFirstError(form);
      return;
    }
    setSubmitting(true);
    const errorKey = await onSubmitCode(v.code);
    setSubmitting(false);
    if (errorKey) setFormError(t(errorKey));
  };

  const resend = async () => {
    setFormError('');
    setNotice('');
    setResending(true);
    const errorKey = await onResend();
    setResending(false);
    // Supabase Auth sent one less than a minute ago (say, before a reload): the button counts down
    if (errorKey === CODE_TOO_SOON) {
      setNotice(t(CODE_TOO_SOON));
      return;
    }
    if (errorKey) {
      setFormError(t(errorKey));
      return;
    }
    setValues({ code: '' });
    setNotice(t('auth.code.resent'));
  };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <FormMessage>{formError}</FormMessage>
      <p role="status" className="text-[14px] text-ink empty:hidden">
        {notice}
      </p>
      <Field id="code" label={t('auth.code.label')} error={errors.code && t(errors.code)}>
        <TextInput
          ref={input}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          className="text-center font-mono text-[24px] tracking-[0.5em]"
          {...bind('code')}
        />
      </Field>
      <Button type="submit" size="lg" loading={submitting} className="w-full">
        {submitLabel}
      </Button>
      <Button
        variant="outline"
        size="lg"
        loading={resending}
        disabled={wait > 0}
        className="w-full"
        onClick={resend}
      >
        {wait > 0 ? countdownText('auth.code.resendIn', wait) : t('auth.code.resend')}
      </Button>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center self-start text-[15px] text-ink underline"
        >
          {backLabel}
        </button>
      )}
      <p className="text-[14px] text-ink-muted">{t('auth.code.spam')}</p>
    </form>
  );
}
