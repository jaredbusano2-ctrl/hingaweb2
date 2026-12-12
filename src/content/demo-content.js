// DEMO MODE ONLY (docs/demo.md; team decision in docs/questions.md, "Demo mode").
// Sample values for local demos, screenshots and the staging site. Used only when the build has
// VITE_DEMO_CONTENT=true; with the flag off, nothing in this file reaches the bundle.
// The hotlines are real public lines, labelled by network and never marked as samples. Everything
// else is fictional (made-up names, room and hours, 000 numbers, example.org emails), and each of
// those values says on screen that it is a sample (decisions of 13 December).
// Never ship a pilot build with these values (build:pilot refuses the flag).
// Keep every value a plain string: a shared constant inside a template string stays in the bundle
// even with the flag off.

export const DEMO_SITE = {
  officeOpens: '08:00',
  officeCloses: '17:00',
  holidays: ['2026-11-02', '2026-11-30', '2026-12-08'],
  officeLocation: 'Room 101, Senior High Building (sample, not a real room)',
  officeHoursText: 'Mon–Fri, 8:00 AM–5:00 PM (sample, not the real hours)',
  staffSupportContact: 'the school IT office',
};

export const DEMO_DIRECTORY = {
  // Replaces the two placeholder hotlines in directory.js. The NCMH Crisis Hotline has one number
  // per network, so each number gets its own entry and Call button, in this order. 911 stays the
  // one emergency line.
  hotlines: [
    {
      id: 'hotline_mental_health',
      name: 'NCMH Crisis Hotline',
      number: '1553 (landline, toll-free nationwide)',
      dial: '1553',
      note: 'Crisis support, 24/7',
      emergency: false,
    },
    {
      id: 'hotline_mental_health_globe',
      name: 'NCMH Crisis Hotline',
      number: '0917 899 8727 (Globe/TM)',
      dial: '09178998727',
      note: 'Crisis support, 24/7',
      emergency: false,
    },
    {
      id: 'hotline_mental_health_smart',
      name: 'NCMH Crisis Hotline',
      number: '0919 057 1553 (Smart/TNT)',
      dial: '09190571553',
      note: 'Crisis support, 24/7',
      emergency: false,
    },
    {
      id: 'hotline_emergency',
      name: 'National Emergency Hotline',
      number: '911',
      dial: '911',
      note: 'Police, fire, and medical emergencies',
      emergency: true,
    },
  ],
  guidance: {
    personInCharge: 'Sample Guidance Associate (not a real person)',
    roleTitle: 'Guidance Associate',
    phone: '(082) 000 0000 (sample, not a real contact)',
    dial: '0820000000',
  },
  ipbm: {
    description: 'Psychiatric and psychological services for referred students',
    phone: '(082) 000 0001 (sample, not a real contact)',
    email: 'ipbm-sample@example.org (sample, not a real contact)',
  },
  external: {
    name: 'Sample Psychology Clinic (not a real clinic)',
    description: 'Private counselling and psychological assessment',
    phone: '(082) 000 0002 (sample, not a real contact)',
    email: 'clinic-sample@example.org (sample, not a real contact)',
  },
};
