// Form validation (zod 4). Messages are copy keys; the UI shows t(message).
import { z } from 'zod';
import { FIELD_MAX, FIELD_MAX_BYTES, disclosedBytes } from '../../config/field-sizes.js';

const email = z.string().trim().toLowerCase().pipe(z.email('auth.errors.email'));
// Dec 2026 (12 December, decision 2): the profile also has a byte limit, so the copy staff see with a
// crisis event stays under 1 KB (students_*_bytes). Ordinary text within the character limit always
// fits; only hidden characters, usually pasted in, can pass it.
const fitsCopy = (max) => (value) => disclosedBytes(value) <= max;
// D-22's 12-character rule now applies to staff passwords only: students sign in with an emailed
// code (Phase 12) and have no password.
const newPassword = z.string().min(12, 'auth.errors.passwordShort').max(72, 'auth.errors.generic');

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'auth.errors.fullName')
    .max(FIELD_MAX.fullName, 'auth.errors.fullName')
    .refine(fitsCopy(FIELD_MAX_BYTES.fullName), 'auth.errors.fullNameBytes'),
  email,
  gradeLevel: z.enum(['11', '12'], { error: 'auth.errors.gradeLevel' }),
  section: z
    .string()
    .trim()
    .min(1, 'auth.errors.section')
    .max(FIELD_MAX.section, 'auth.errors.section')
    .refine(fitsCopy(FIELD_MAX_BYTES.section), 'auth.errors.sectionBytes'),
  classAdviser: z
    .string()
    .trim()
    .min(2, 'auth.errors.adviser')
    .max(FIELD_MAX.classAdviser, 'auth.errors.adviser')
    .refine(fitsCopy(FIELD_MAX_BYTES.classAdviser), 'auth.errors.adviserBytes'),
});

/** Student log in (Phase 12): the email only; the code comes next (emailCodeSchema). */
export const loginSchema = z.object({ email });

/** Staff portal log in: staff keep a password (then the authenticator code). */
export const staffLoginSchema = z.object({
  email,
  password: z.string().min(1, 'auth.errors.invalidCredentials'),
});

export const newPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'auth.errors.passwordMatch',
  });

/** Phase 12: the 6-digit code from the email (student log in, sign up, journal). */
export const emailCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'auth.errors.codeFormat'),
});

export const totpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'staff.errors.codeFormat'),
});

/** Turns a zod error into { fieldName: copyKey } (first issue per field). */
export function fieldErrors(zodError) {
  const out = {};
  for (const issue of zodError.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
