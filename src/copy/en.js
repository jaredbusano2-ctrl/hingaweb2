// All English UI text (00 Section 10.1). Components call t('key.path').
// Phase 02 keys live in this file. From Phase 03 on, each phase adds ONE file in src/copy/en/
// and registers it in src/copy/en/index.js. Never change a key another phase owns.
// Colour words are allowed only between the office-tags markers (00 Section 10.4).
import { SITE } from '../config/site.js';
import { sections } from './en/index.js';

export const en = {
  common: {
    loading: 'Loading…',
    // ui-interactive Part 4: short toasts (the full success pages stay as they are)
    toast: {
      saved: 'Saved',
      requestSent: 'Request sent',
    },
    error: {
      title: 'Something went wrong.',
      body: 'This page could not load. Your information has not changed.',
      retry: 'Try again',
    },
    offline:
      "You're offline. Hotlines and crisis information still work. Everything else will load when you're back online.",
    close: 'Close',
    menu: 'Menu',
    footer: SITE.footerLine,
    skipToContent: 'Skip to main content',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    required: 'Required',
    // Dec 2026 (panel): the count under every long text field (notes, and the protocol step).
    characters: {
      count: '{n} of {max} characters',
      left: {
        one: '1 character left',
        other: '{n} characters left',
      },
    },
  },

  nav: {
    public: {
      label: 'Main',
      guides: 'Guides',
      help: 'Where to get help',
      login: 'Log in',
      register: 'Create account',
      needHelp: 'Need help right now?',
      // ui-landing-v2 header
      how: 'How it works',
      breathe: 'Breathe',
      getHelp: 'Get help',
    },
    // ui-landing-v2: site footer
    footer: {
      title: 'Hinga muna.',
      tagline: 'HingaWeb, a mental health platform for senior high students.',
      label: 'Footer',
    },
    student: {
      label: 'Student',
      home: 'Home',
      checkin: 'Check-in',
      myRequests: 'My Requests',
      trends: 'My Trends',
      journal: 'My Journal',
      resources: 'Resources',
      help: 'Where to get help',
      account: 'Account',
      logout: 'Log out',
    },
    staff: {
      label: 'Guidance',
      queue: 'Queue',
      crisis: 'Crisis',
      crisisBadge: '{count} active crisis events',
      referrals: 'Referrals',
      resources: 'Resources',
      account: 'Account',
      signOut: 'Sign out',
    },
    admin: {
      label: 'Administrator',
      console: 'ADMIN CONSOLE',
      accounts: 'Accounts',
      consent: 'Consent',
      reference: 'Reference data',
      resources: 'Resources',
      audit: 'Audit',
      account: 'Account',
      signOut: 'Sign out',
    },
  },

  auth: {
    register: {
      step: 'Step 1 of 2 · Student Registration',
      backToLogin: 'Back to Log in',
      title: 'Create your account',
      lead: 'A calm, private space for senior high students at Rizal Memorial Colleges.',
      fullName: 'Full name',
      fullNamePlaceholder: 'Juan dela Cruz',
      email: 'School email address',
      emailPlaceholder: 'Your school email',
      gradeLevel: 'Grade level',
      gradePlaceholder: 'Select grade level',
      grade11: 'Grade 11',
      grade12: 'Grade 12',
      section: 'Section',
      adviser: 'Class adviser',
      adviserHint: "Your class adviser's full name.",
      submit: 'Continue',
      codeHint: 'We will email you a 6-digit code to confirm the address. No password needed.',
      codeSubmit: 'Confirm my email',
      next: 'Next you will read what HingaWeb keeps private and what it cannot, before you write anything.',
      haveAccount: 'Already have an account?',
      login: 'Log in',
      trust: 'No social logins · No public profile · Encrypted student data',
    },
    login: {
      chip: 'Private to you',
      backHome: 'Back to home',
      title: 'Welcome back',
      lead: 'Take a slow breath. Your thoughts remain your own.',
      email: 'School email address',
      codeHint: 'We will email you a 6-digit code. No password needed.',
      send: 'Send me a code',
      submit: 'Log in',
      newHere: 'New here?',
      create: 'Create an account',
      needHelp: 'Need help right now?',
    },
    // Phase 12 (1.3.2.6): the emailed 6-digit code, for log in, sign up, and the journal
    code: {
      title: 'Check your email',
      lead: 'We sent a 6-digit code to {email}. It works for 10 minutes.',
      label: '6-digit code',
      resend: 'Send a new code',
      // Dec 2026 Phase 2: Supabase Auth sends one code a minute to an address
      resendIn: {
        one: 'Send a new code in 1 second',
        other: 'Send a new code in {seconds} seconds',
      },
      tooSoon:
        'We can send one code a minute. Use the last code we sent, or ask for a new one when the timer ends.',
      resent: 'A new code is on its way. Use the newest one.',
      changeEmail: 'Use a different email',
      spam: 'If you do not see it in a few minutes, check your spam folder.',
    },
    confirmed: {
      title: 'Your email is confirmed',
      bodySignedIn: 'Your account is ready.',
      bodySignedOut: 'You can now log in.',
      continue: 'Continue',
      login: 'Log in',
    },
    errors: {
      fullName: 'Enter your full name.',
      email: 'Enter a valid email address.',
      gradeLevel: 'Choose your grade level.',
      section: 'Enter your section.',
      adviser: "Enter your class adviser's name.",
      // Dec 2026 (12 December): ordinary text within the length limit always fits. Only hidden
      // characters, usually pasted in, can make a field too large to save.
      fullNameBytes:
        'Type your full name again instead of pasting it. It has hidden characters that make it too long to save.',
      sectionBytes:
        'Type your section again instead of pasting it. It has hidden characters that make it too long to save.',
      adviserBytes:
        "Type your class adviser's name again instead of pasting it. It has hidden characters that make it too long to save.",
      passwordShort: 'Use at least 12 characters.',
      passwordMatch: 'The passwords do not match.',
      invalidCredentials: 'That email and password do not match. Try again.',
      emailNotConfirmed:
        'Confirm your email first. Open the link we sent when you created your account.',
      rateLimited: 'Too many attempts. Wait a minute, then try again.',
      codeFormat: 'Enter the 6-digit code from the email.',
      invalidCode: 'That code is wrong or has expired. Check the newest email, or send a new code.',
      staffOnStudentPage: 'This is the student log in. Staff sign in through the staff portal.',
      staffPortalLink: 'Go to the staff portal',
      notStudent: 'This account is not set up as a student account. Contact the guidance office.',
      generic: 'We could not finish that right now. Try again.',
    },
  },

  staff: {
    portal: {
      label: 'STAFF PORTAL',
    },
    login: {
      title: 'Guidance office sign in',
      lead: 'Access to student identity records and priority queues requires multi-factor authentication.',
      badge: 'Staff access',
      cardTitle: 'Guidance office sign in',
      cardLead: 'Authorized guidance personnel and administrators.',
      email: 'Work email address',
      password: 'Password',
      passwordHint: 'Staff passwords are at least 12 characters.',
      submit: 'Continue',
      provisioned:
        'Staff accounts are created by the system administrator. Self-registration is disabled.',
      timeoutNote: 'Sessions end automatically after 15 minutes of inactivity.',
      obligationTitle: 'CONFIDENTIALITY OBLIGATION',
      obligationBody:
        'Student names disclosed through support requests are confidential. Every opening of a support request or crisis event is recorded in an audit trail.',
    },
    verify: {
      badge: 'Security verification',
      title: 'Enter your verification code',
      lead: 'Open your authenticator app and enter the current code.',
      codeLabel: 'Security verification code',
      submit: 'Verify',
      back: 'Back to sign in',
      lost: 'Lost access to your authenticator? Contact {contact}.',
    },
    setup: {
      title: 'Set up your staff account',
      step1: 'Step 1 of 2 · Choose a password',
      step2: 'Step 2 of 2 · Add your authenticator app',
      password: 'New password',
      passwordHint: 'Use at least 12 characters.',
      confirmPassword: 'Confirm password',
      savePassword: 'Save password',
      scan: 'Scan this code with your authenticator app.',
      qrAlt: 'QR code for your authenticator app',
      manual: "Can't scan it? Enter this key in the app instead:",
      showKey: 'Show key',
      hideKey: 'Hide key',
      codeLabel: 'Enter the 6-digit code your app shows',
      finish: 'Finish setup',
      noSession: 'This setup link is not valid. Ask the administrator to send a new invitation.',
    },
    timeout: {
      title: 'Your session has ended',
      body: 'You were signed out after 15 minutes without activity. This protects the student information on this screen.',
      action: 'Sign in again',
      note: 'Restricted access · Sign in again to continue',
    },
    errors: {
      invalidCredentials: 'That email and password do not match. Try again.',
      notStaff: 'This account is not a staff account. Students log in on the student page.',
      inactive: 'This account is not active. Contact the administrator.',
      invalidCode: 'That code did not work. Check your app and enter the newest code.',
      codeFormat: 'Enter the 6 digits from your app.',
      rateLimited: 'Too many attempts. Wait a minute, then try again.',
      generic: 'We could not finish that right now. Try again.',
    },
  },

  notFound: {
    title: 'Page not found',
    body: 'This page does not exist.',
    action: 'Go to the home page',
  },

  dev: {
    placeholder: 'This screen is built in Phase {phase}.',
    missingConfig:
      'HingaWeb is not configured. Copy .env.example to .env.local, fill both values, then restart.',
  },

  ...sections,
};
