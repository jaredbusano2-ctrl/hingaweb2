import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  loginSchema,
  staffLoginSchema,
  newPasswordSchema,
  emailCodeSchema,
  totpSchema,
  fieldErrors,
} from './schemas.js';

const valid = {
  fullName: 'Ana Reyes',
  email: ' Ana@Example.test ',
  gradeLevel: '12',
  section: 'HUMSS-A',
  classAdviser: 'Mr. Ramon Cruz',
};

describe('registerSchema', () => {
  it('accepts a valid form and normalises the email', () => {
    const r = registerSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data.email).toBe('ana@example.test');
  });
  it('reports each problem with a copy key', () => {
    const r = registerSchema.safeParse({
      ...valid,
      fullName: 'A',
      email: 'nope',
      gradeLevel: '',
      section: '',
      classAdviser: '',
    });
    expect(fieldErrors(r.error)).toEqual({
      fullName: 'auth.errors.fullName',
      email: 'auth.errors.email',
      gradeLevel: 'auth.errors.gradeLevel',
      section: 'auth.errors.section',
      classAdviser: 'auth.errors.adviser',
    });
  });
  it('asks for no password (Phase 12: students sign in with an emailed code)', () => {
    const r = registerSchema.safeParse({ ...valid, password: 'x' });
    expect(r.success).toBe(true);
    expect(r.data).not.toHaveProperty('password');
  });

  // Dec 2026 (12 December, decision 2): the byte limit that keeps the crisis copy under 1 KB.
  it('accepts the longest names the form allows, even in three-byte characters', () => {
    const r = registerSchema.safeParse({
      ...valid,
      fullName: '漢'.repeat(120),
      section: '漢'.repeat(60),
      classAdviser: '"'.repeat(120),
    });
    expect(r.success).toBe(true);
  });
  it('refuses hidden characters that would make a field too large, with a plain message', () => {
    const hidden = '\u0001'.repeat(60);
    const r = registerSchema.safeParse({
      ...valid,
      fullName: `Ana${hidden}`,
      section: `A${'\u0001'.repeat(30)}`,
      classAdviser: `Ana${hidden}`,
    });
    expect(fieldErrors(r.error)).toEqual({
      fullName: 'auth.errors.fullNameBytes',
      section: 'auth.errors.sectionBytes',
      classAdviser: 'auth.errors.adviserBytes',
    });
    // One hidden character fewer fits (357 bytes in the copies), as in the database test
    expect(
      registerSchema.safeParse({ ...valid, fullName: `Ana${'\u0001'.repeat(59)}` }).success,
    ).toBe(true);
  });
});

describe('other schemas', () => {
  it('validate login, the emailed code, staff new password, and TOTP code', () => {
    expect(loginSchema.safeParse({ email: 'a@b.test' }).success).toBe(true);
    // Staff keep their password: the staff schema must pass it through
    expect(staffLoginSchema.safeParse({ email: 'a@b.test', password: 'x' }).data).toEqual({
      email: 'a@b.test',
      password: 'x',
    });
    expect(
      fieldErrors(staffLoginSchema.safeParse({ email: 'a@b.test', password: '' }).error),
    ).toEqual({
      password: 'auth.errors.invalidCredentials',
    });
    expect(fieldErrors(loginSchema.safeParse({ email: 'nope' }).error)).toEqual({
      email: 'auth.errors.email',
    });
    expect(emailCodeSchema.safeParse({ code: ' 042757 ' }).data).toEqual({ code: '042757' });
    expect(fieldErrors(emailCodeSchema.safeParse({ code: '12345' }).error)).toEqual({
      code: 'auth.errors.codeFormat',
    });
    // D-22's 12 characters is now a staff-only rule
    expect(
      newPasswordSchema.safeParse({ password: '123456789012', confirmPassword: '123456789012' })
        .success,
    ).toBe(true);
    expect(
      fieldErrors(
        newPasswordSchema.safeParse({ password: 'short', confirmPassword: 'short' }).error,
      ),
    ).toEqual({
      password: 'auth.errors.passwordShort',
    });
    expect(totpSchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(fieldErrors(totpSchema.safeParse({ code: '12a456' }).error)).toEqual({
      code: 'staff.errors.codeFormat',
    });
  });
});
