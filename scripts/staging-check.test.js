import { describe, it, expect } from 'vitest';
import { CODE_EMAILS, SITE, authChecks, authNotes } from './staging-check.js';
import { read } from './lib.js';

// The settings in docs/deploy/supabase-dashboard-steps.md, with the repository's two templates.
const GOOD = {
  site_url: SITE,
  uri_allow_list: `${SITE}/**`,
  mailer_otp_length: 6,
  mailer_otp_exp: 600,
  mailer_subjects_magic_link: 'Your HingaWeb code',
  mailer_templates_magic_link_content: read('supabase/templates/login-code.html'),
  mailer_subjects_confirmation: 'Your HingaWeb code',
  mailer_templates_confirmation_content: read('supabase/templates/signup-code.html'),
  smtp_host: 'smtp-relay.brevo.com',
  smtp_port: '587',
  smtp_user: 'brevo-login-for-test',
  smtp_admin_email: 'sender-for-test@example.org',
  smtp_sender_name: 'HingaWeb',
};
// What hingaweb-staging held on 14 December 2026: Supabase's defaults.
const SUPABASE_DEFAULT_LINK_EMAIL =
  '<h2>Your sign-in link</h2>\n\n<p>Follow the link below to sign in.</p>\n' +
  '<p><a href="{{ .ConfirmationURL }}">Sign in</a></p>';

const failing = (config) =>
  authChecks(config)
    .filter((c) => !c.ok)
    .map((c) => c.name);
const [MAGIC_LINK, CONFIRM_SIGNUP] = CODE_EMAILS.map((e) => e.name);
const SMTP = "custom SMTP is on (not Supabase's built-in sender)";

describe('staging-check, part 1: auth settings (14 December)', () => {
  it('passes the dashboard-steps settings with the repository templates', () => {
    expect(authChecks(GOOD)).toHaveLength(6);
    expect(failing(GOOD)).toEqual([]);
  });

  it('fails a Site URL on localhost, as Supabase leaves it', () => {
    expect(failing({ ...GOOD, site_url: 'http://localhost:3000' })).toEqual([
      `Site URL is ${SITE}`,
    ]);
    expect(failing({ ...GOOD, site_url: 'http://127.0.0.1:5173' })).toEqual([
      `Site URL is ${SITE}`,
    ]);
  });

  it('fails an empty redirect list, a local redirect URL or another site', () => {
    const name = 'redirect URLs: the staging address only';
    expect(failing({ ...GOOD, uri_allow_list: '' })).toEqual([name]);
    expect(failing({ ...GOOD, uri_allow_list: `${SITE}/**,http://localhost:5173/**` })).toEqual([
      name,
    ]);
    expect(failing({ ...GOOD, uri_allow_list: 'https://example.org/**' })).toEqual([name]);
  });

  it('fails a code that is not 6 digits valid 600 seconds (Supabase default: 8 and 3600)', () => {
    const name = 'email code: 6 digits, valid 600 seconds';
    expect(failing({ ...GOOD, mailer_otp_length: 8 })).toEqual([name]);
    expect(failing({ ...GOOD, mailer_otp_exp: 3600 })).toEqual([name]);
  });

  it("fails Supabase's default link email: no {{ .Token }}, and a {{ .ConfirmationURL }}", () => {
    const checks = authChecks({
      ...GOOD,
      mailer_subjects_magic_link: 'Your sign-in link',
      mailer_templates_magic_link_content: SUPABASE_DEFAULT_LINK_EMAIL,
    });
    const magic = checks.find((c) => c.name === MAGIC_LINK);
    expect(magic.ok).toBe(false);
    expect(magic.detail).toContain('no {{ .Token }}');
    expect(magic.detail).toContain('{{ .ConfirmationURL }}');
    expect(checks.filter((c) => !c.ok)).toHaveLength(1);
  });

  it('fails a code email that also holds a link, and an empty one', () => {
    const withLink = `${GOOD.mailer_templates_confirmation_content}<a href="{{.ConfirmationURL}}">Go</a>`;
    expect(failing({ ...GOOD, mailer_templates_confirmation_content: withLink })).toEqual([
      CONFIRM_SIGNUP,
    ]);
    expect(failing({ ...GOOD, mailer_templates_confirmation_content: null })).toEqual([
      CONFIRM_SIGNUP,
    ]);
  });

  it('accepts {{.Token}} written without spaces', () => {
    const body = '<p>Your HingaWeb code: {{.Token}}</p>';
    expect(failing({ ...GOOD, mailer_templates_magic_link_content: body })).toEqual([]);
  });

  it('fails when custom SMTP is off', () => {
    const off = { smtp_host: null, smtp_port: null, smtp_user: null, smtp_admin_email: null };
    expect(failing({ ...GOOD, ...off })).toEqual([SMTP]);
    expect(failing({ ...GOOD, smtp_host: '' })).toEqual([SMTP]);
  });

  it('never shows the SMTP login, password or sender address', () => {
    const shown = JSON.stringify([
      authChecks({ ...GOOD, smtp_pass: 'smtp-key-for-test' }),
      authNotes(GOOD),
    ]);
    expect(shown).not.toMatch(/brevo-login-for-test|sender-for-test|smtp-key-for-test/);
    expect(shown).toContain('smtp-relay.brevo.com:587');
  });
});
