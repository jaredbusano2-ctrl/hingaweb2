// Phase 03 copy: landing (Fig 7), guides, where to get help (Fig 14), hotlines, emergency notice.
export const publicCopy = {
  landing: {
    // ui-landing-v2 (design: docs/design/HingaWeb-Landing.pdf). title, lead, leadNot, listenNote
    // are the plan's Fig 7 text and are unchanged.
    title: 'A private place to check in with yourself.',
    lead: "HingaWeb helps you notice how you are doing and connects you to your school's guidance office when you want support.",
    leadNot: 'It is not a diagnosis and it is not a replacement for talking to someone.',
    tryCheckin: 'Try a check-in',
    seeHow: 'See how it works',
    listenNote: 'The guidance office is here to listen without judgment.',
    mood: {
      title: "How's today, honestly?",
      note: 'Nothing is saved until you make an account.',
      good: 'Good',
      okay: 'Okay',
      notSure: 'Not sure',
      low: 'Low',
      overwhelmed: 'Overwhelmed',
      reply: {
        good: 'Glad to hear it. A short check-in can help you notice what is going well.',
        okay: 'Okay is a fine place to be. A check-in can help you see how your week is going.',
        notSure: 'That is okay too. A few short questions can help you sort it out.',
        low: 'Thank you for being honest. You do not have to carry this on your own.',
        overwhelmed: 'That sounds like a lot. Take it one breath at a time.',
      },
      talkNow: 'Want to talk to someone now?',
      talkLink: 'See who you can call',
    },
    how: {
      title: 'How HingaWeb works',
      lead: 'You go at your own pace. Nothing happens unless you choose it.',
      step1Kicker: 'First',
      step1Title: 'Check in with yourself',
      step1Body:
        'Answer a few short questions about school, home, your mood and your stress. It takes a couple of minutes.',
      step2Kicker: 'Then',
      step2Title: 'Notice your patterns',
      step2Body: 'See how your week has been going, so it is easier to name what you are feeling.',
      step3Kicker: "Whenever you're ready",
      step3Title: 'Talk to your guidance office',
      step3Body:
        'Send a request to talk with the guidance office when you are ready. You decide if and when.',
      days: 'M T W T F S S',
    },
    breathe: {
      title1: 'Hinga muna.',
      title2: 'Take one slow minute.',
      body: 'When things feel heavy, a few slow breaths can help you settle enough to notice what you need. Follow the shape: it grows as you breathe in and shrinks as you breathe out.',
      inFor: 'In',
      holdFor: 'Hold',
      outFor: 'Out',
      forSeconds: 'for {n}',
      start: 'Start breathing',
      stop: 'Stop',
      ready: 'Ready when you are',
      readyHint: 'Press start and follow the shape.',
    },
    reads: {
      title: 'Short reads for real days',
      browse: 'Browse all guides',
    },
    help: {
      title: 'If you need help right now',
      lead: 'Free and confidential support is ready 24/7 for you or someone you know.',
      officeTitle: 'Your guidance office',
      request: 'Request a talk',
    },
    faq: {
      title: 'Questions students ask',
      q1: 'Is HingaWeb a diagnosis?',
      a1: 'No. HingaWeb helps you notice how you are doing and reach your guidance office when you want to. It does not tell you what is wrong, and it does not replace talking to someone.',
      q2: 'Do I have to talk to the guidance office?',
      a2: 'No. Talking to the guidance office is always your choice. Nothing is sent to them unless you choose to send it.',
      q3: 'Who can see my check-ins?',
      a3: 'Only you. School staff cannot open your check-ins, not even the guidance office. If you choose to send a support request, the guidance office sees your name, grade, section and class adviser, your answers to the four questions from your latest check-in, and what you write in the request. They never see your mood, your stress, your check-in notes or your other check-ins. If you tick one of the safety items, the guidance office is told right away and sees your name, grade, section, class adviser and the item you ticked.',
      q4: 'What if I need help right now?',
      a4: 'Call one of the hotlines on this page. They are free and open 24/7. HingaWeb is not for emergencies: if you are in immediate danger, call {number} now.',
    },
  },

  guides: {
    chip: 'Free to read without an account',
    title: 'Guides',
    lead: 'Short guides for high school life. Free to read anytime without creating an account.',
    filterLabel: 'Filter guides by area',
    all: 'All',
    read: 'Read guide',
    opensNewTab: '(opens in a new tab)',
    // user request 2026-10-11 (guide captions)
    source: 'From {source} · opens in a new tab',
    readLabel: 'Read guide: {title} (opens in a new tab)',
    emptyTitle: 'No guides yet',
    emptyBody: 'The guidance office has not published any guides yet. Please check again later.',
    emptyFilterTitle: 'No guides in this area yet',
    emptyFilterBody: 'Choose another area or All.',
    matchedNote: 'Signed in? See guides matched to your check-in on the Resources page.',
    matchedLink: 'Go to Resources',
  },

  help: {
    chip: 'Free to use · No account needed',
    title: 'Where to get help',
    lead: 'A directory of people and organizations ready to support you, inside school and out. Reaching out is always your choice.',
    office: {
      eyebrow: 'CAMPUS ANCHOR',
      title: 'Your school guidance office',
      personLabel: 'Guidance staff in charge',
      locationLabel: 'Location',
      hoursLabel: 'Office hours',
      phoneLabel: 'Phone',
      privacyLabel: 'Student privacy',
      privacyValue: 'Confidential',
      privacyNote: 'If someone may be in danger, the office must act to keep them safe.',
      visit: 'You can visit the office in person, or send a support request.',
      send: 'Send a support request',
      sendNote: 'Your name and class details are shared only when you send a request.',
      call: 'Call the guidance office',
    },
    specialists: {
      title: 'Specialist services',
      lead: 'Organizations outside school that offer specialized support for young people.',
      partner: 'Partner organization',
      external: 'External professionals',
      phoneLabel: 'Phone',
      emailLabel: 'Email',
    },
    hotlines: {
      eyebrow: 'ALWAYS ON STANDBY',
      title: 'Crisis hotlines, available 24 hours',
    },
    closing:
      'Take things one breath at a time. Asking for guidance is a quiet act of courage, not a sign of weakness.',
  },

  hotlines: {
    cardTitle: 'Need help right now?',
    cardChip: 'Immediate support',
    cardLead:
      'If you or someone you know is in immediate distress, free and confidential support is ready 24/7.',
    call: 'Call {number}',
    callLabel: 'Call {name} at {number}',
  },

  emergency: {
    notice: 'HingaWeb is not for emergencies. If you are in immediate danger, call {number} now.',
  },
};
