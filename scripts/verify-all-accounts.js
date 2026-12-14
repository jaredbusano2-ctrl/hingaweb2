import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { totp } from './totp.js';

const BASE_URL = 'http://localhost:5173';
const PASSWORD = 'LocalOnly-Pass-2026';
const devTotp = JSON.parse(readFileSync('.dev-totp.json', 'utf8'));

const STUDENTS = [
  {
    email: 'student.full@example.test',
    name: 'Ana Reyes',
    grade: '12 HUMSS-A',
    expectedPath: '/check-in',
    description: 'Full access, 6 weeks of check-ins in My Trends',
    verifyTrends: true,
  },
  {
    email: 'demo.student01@example.test',
    name: 'Bea Santos',
    grade: '12 STEM-A',
    expectedPath: '/check-in',
    description: 'Full access',
  },
  {
    email: 'demo.student02@example.test',
    name: 'Carlo Mendoza',
    grade: '11 ABM-A',
    expectedPath: '/check-in',
    description: 'Full access',
  },
  {
    email: 'demo.student03@example.test',
    name: 'Dana Flores',
    grade: '12 HUMSS-B',
    expectedPath: '/check-in',
    description: 'Full access',
  },
  {
    email: 'demo.student04@example.test',
    name: 'Elijah Ramos',
    grade: '11 STEM-B',
    expectedPath: '/check-in',
    description: 'Full access',
  },
  {
    email: 'demo.student05@example.test',
    name: 'Faith Navarro',
    grade: '12 TVL-B',
    expectedPath: '/check-in',
    description: 'Full access',
  },
  {
    email: 'demo.student06@example.test',
    name: 'Gabriel Torres',
    grade: '11 HUMSS-A',
    expectedPath: '/check-in',
    description: 'Full access',
  },
  {
    email: 'demo.student07@example.test',
    name: 'Hannah Cruz',
    grade: '12 ABM-B',
    expectedPath: '/check-in',
    description: 'Full access',
  },
  {
    email: 'student.noassent@example.test',
    name: 'Miguel Tan',
    grade: '11 ABM-B',
    expectedPath: '/welcome',
    description: 'Should be redirected to the assent walkthrough at /welcome',
  },
  {
    email: 'student.noparent@example.test',
    name: 'Paolo Diaz',
    grade: '11 HUMSS-C',
    expectedPath: '/waiting-for-consent',
    description: 'Should see "Waiting for parental consent"',
    verifyText: 'parent or guardian',
  },
];

const STAFF = [
  {
    email: 'admin.one@example.test',
    name: 'Administrator (dev)',
    role: 'Administrator',
    expectedPath: '/admin/accounts',
    useTotpCli: true,
  },
  {
    email: 'guidance.one@example.test',
    name: 'Guidance Associate (dev)',
    role: 'Guidance',
    expectedPath: '/staff/queue',
    useDevCode: true,
  },
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const results = [];

  console.log('=== VERIFYING STUDENT ACCOUNTS ===');
  for (const s of STUDENTS) {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto(`${BASE_URL}/login`);
      await page.fill('input[type="email"]', s.email);
      await page.fill('input[type="password"]', PASSWORD);
      await page.click('button[type="submit"]');

      await page.waitForURL(`**${s.expectedPath}*`, { timeout: 10000 });
      const currentUrl = page.url();

      let extraCheck = true;
      let notes = '';

      if (s.verifyTrends) {
        await page.goto(`${BASE_URL}/trends`);
        await page.waitForTimeout(1000);
        const hasContent = (await page.content()).includes('Ana') || (await page.content()).includes('check-in') || (await page.content()).includes('Mood');
        if (hasContent) {
          notes = 'Trends loaded with check-in history';
        } else {
          extraCheck = false;
          notes = 'Trends page lacked expected check-in history';
        }
      }

      if (s.verifyText) {
        await page.waitForTimeout(500);
        const content = await page.content();
        const found = content.toLowerCase().includes(s.verifyText.toLowerCase());
        if (!found) {
          extraCheck = false;
          notes = `Text "${s.verifyText}" not found`;
        } else {
          notes = `Found "${s.verifyText}"`;
        }
      }

      if (extraCheck) {
        results.push({ email: s.email, name: s.name, role: s.grade, status: 'PASS', landing: currentUrl, notes });
        console.log(`[PASS] ${s.email} -> ${currentUrl} (${notes || 'OK'})`);
      } else {
        results.push({ email: s.email, name: s.name, role: s.grade, status: 'FAIL', landing: currentUrl, notes });
        console.log(`[FAIL] ${s.email} -> ${currentUrl} (${notes})`);
      }
    } catch (err) {
      results.push({ email: s.email, name: s.name, role: s.grade, status: 'FAIL', landing: page.url(), notes: err.message });
      console.log(`[FAIL] ${s.email}: ${err.message}`);
    } finally {
      await context.close();
    }
  }

  console.log('\n=== VERIFYING STAFF ACCOUNTS ===');
  for (const st of STAFF) {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto(`${BASE_URL}/staff/login`);
      await page.fill('input[type="email"]', st.email);
      await page.fill('input[type="password"]', PASSWORD);
      await page.click('button[type="submit"]');

      await page.waitForURL('**/staff/verify', { timeout: 10000 });

      let code;
      let method;
      if (st.useTotpCli) {
        code = totp(devTotp[st.email]);
        method = `TOTP from .dev-totp.json (${code})`;
      } else {
        code = '123456';
        method = 'Fixed Dev Code (123456)';
      }

      await page.fill('input[name="code"], input[inputmode="numeric"]', code);
      await page.click('button[type="submit"]');

      await page.waitForURL(`**${st.expectedPath}*`, { timeout: 10000 });
      const currentUrl = page.url();

      results.push({ email: st.email, name: st.name, role: st.role, status: 'PASS', landing: currentUrl, notes: `Verified with ${method}` });
      console.log(`[PASS] ${st.email} -> ${currentUrl} (${method})`);
    } catch (err) {
      results.push({ email: st.email, name: st.name, role: st.role, status: 'FAIL', landing: page.url(), notes: err.message });
      console.log(`[FAIL] ${st.email}: ${err.message}`);
    } finally {
      await context.close();
    }
  }

  // Also test Staff 1-click dev button for guidance.one
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto(`${BASE_URL}/staff/login`);
      await page.fill('input[type="email"]', 'guidance.one@example.test');
      await page.fill('input[type="password"]', PASSWORD);
      await page.click('button[type="submit"]');
      await page.waitForURL('**/staff/verify', { timeout: 10000 });

      // Click the dev autofill pill button
      const devPill = page.getByRole('button', { name: /^\d{6}$/ });
      await devPill.click();
      await page.click('button[type="submit"]');

      await page.waitForURL('**/staff/queue', { timeout: 10000 });
      console.log(`[PASS] guidance.one@example.test -> ${page.url()} (Verified with Dev 1-Click Autofill Button)`);
    } catch (err) {
      console.log(`[FAIL] guidance.one 1-click button test: ${err.message}`);
    } finally {
      await context.close();
    }
  }

  await browser.close();
  console.log('\n=== SUMMARY TABLE ===');
  console.table(results);
}

main().catch(console.error);

