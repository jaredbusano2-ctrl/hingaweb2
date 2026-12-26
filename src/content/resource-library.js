// HingaWeb resource library (user request, 2026-12-24). The team writes these guides; the
// guidance office only approves them (Phase 15: an approved guide is published, every other guide
// is a draft). Each guide links to one public page: Philippine government offices first (DOLE,
// UniFAST, the UP Office of Admissions), then WHO and UNICEF. Foreign university and NHS pages
// are kept only for general topics where no local page fits (study skills, asking a teacher,
// choosing a course, breathing). Every link was opened in a browser on 24 December 2026; six
// country-specific links (NHS, the UK National Careers Service, the Queensland Government) were
// replaced on 26 December 2026.
//
// What is here is what students read: the title, a short summary in plain English for senior high
// students in the Philippines, and the name of the source. The four area tags are NOT here: they
// stay out of the browser bundle (2.1.6.1.5) in scripts/resource-library.js.
//
// Rules for every summary (00 Section 10.3; scripts/check-copy.js checks them): no diagnosis, no
// labels, no clinical advice. No guide stands in for the crisis path: hurting yourself, someone
// hurting you, or not feeling safe goes to the help lines, never to a guide.

/** One entry per guide: key (stable id for the tags), title, url, source shown on the card, summary. */
export const RESOURCE_LIBRARY = Object.freeze([
  // ---- School work (C1) ----
  {
    key: 'study-planning',
    title: 'Plan your study week',
    url: 'https://www.cmu.edu/student-success/other-resources/need-advice/identify-problem/create-good-weekly-schedule.html',
    source: 'Carnegie Mellon University',
    summary:
      'A weekly plan shows you where your time really goes. Start with the fixed things, like classes and travel, then fit in study time, chores and rest, and keep some free time on purpose.',
  },
  {
    key: 'exam-stress',
    title: 'Exam stress: staying steady before tests',
    url: 'https://www.unicef.org/india/stories/how-deal-anxiety-exams',
    source: 'UNICEF',
    summary:
      'Feeling worried before exams is normal. UNICEF’s tips for students include talking with family and friends about how you feel, going to bed at the same time each night, and putting your phone away before you sleep. When you feel restless, try breathing slowly and deeply.',
  },
  {
    key: 'procrastination',
    title: 'Deadlines and putting things off',
    url: 'https://learningcenter.unc.edu/tips-and-tools/how-to-tame-procrastination/',
    source: 'University of North Carolina',
    summary:
      'Putting off schoolwork usually has a reason, like a task that feels too big. Learn why it happens, then try simple fixes: break the task into small pieces and work in short blocks with breaks.',
  },
  {
    key: 'ask-teacher',
    title: 'Asking a teacher for help',
    url: 'https://www.niu.edu/academic-support/student-guides/talking-with-your-professor.shtml',
    source: 'Northern Illinois University',
    summary:
      'Most teachers are glad when students ask questions, and asking shows that you care about your work. This guide is written for college, but the ideas fit senior high too: how to ask in class and how to get ready for a one-on-one talk.',
  },
  // ---- Home and family (C2) ----
  {
    key: 'family-talk',
    title: 'Talking with your family about how you feel',
    url: 'https://www.unicef.org/ukraine/en/stories/talking-about-mental-health-home-what-do-you-wish-your-parents-knew',
    source: 'UNICEF',
    summary:
      'Young people wrote this guide with UNICEF to help families talk more openly. Read it for ideas on what to say, or share it with a parent or guardian if that is easier than starting the talk yourself.',
  },
  {
    key: 'money-worries',
    title: 'When money worries are on your mind',
    url: 'https://www.unicef.org/vietnam/stories/family-budgeting-times-financial-stress',
    source: 'UNICEF',
    summary:
      'When money is tight at home, it can be hard to focus on school. UNICEF’s family budgeting steps, written for parents, show how to list what your family spends each month, sort needs from wants, and decide together where to spend less. You can share them with a parent or guardian, and talk with your guidance office if money worries are affecting school.',
  },
  {
    key: 'college-aid',
    title: 'Help paying for college: the Tertiary Education Subsidy',
    url: 'https://unifast.gov.ph/tes.html',
    source: 'UniFAST',
    summary:
      'UniFAST runs the Tertiary Education Subsidy, a government grant for college students in state, local and recognized private colleges. The page lists who can apply, the documents you need, and which students are first in line. Ask your guidance office about other scholarships and their deadlines.',
  },
  {
    key: 'home-heavy',
    title: 'When home feels heavy',
    url: 'https://www.unicef.org/india/stories/six-tips-adolescents-building-better-relationships-parents',
    source: 'UNICEF',
    summary:
      'Tension at home happens in many families. UNICEF’s checklist for teenagers suggests spending one-to-one time with a parent, doing things you both enjoy, and talking about everyday things, and it reminds you that you can ask a trusted adult or your guidance counselor for help. If someone at home is hurting you or you do not feel safe, call one of the help lines on this site right away.',
  },
  // ---- Future (C3) ----
  {
    key: 'choosing-course',
    title: 'Choosing a college course',
    url: 'https://advising.unc.edu/majors-minors/',
    source: 'University of North Carolina',
    summary:
      'It is normal not to know yet what you want to study. A good choice starts with your talents, interests and values: find out what each course involves, and talk your options over with an adviser.',
  },
  {
    key: 'college-applications',
    title: 'Applying to college: what the UPCAT asks for',
    url: 'https://upcat.up.edu.ph/htmls/aboutupcat.html',
    source: 'UP Office of Admissions',
    summary:
      'The University of the Philippines explains its first-year application: who can apply, the forms and grades you need, and the dates. Other colleges ask for similar things, so use it as a checklist, and write down each school’s deadline as soon as it is announced.',
  },
  {
    key: 'career-exploration',
    title: 'Exploring careers that fit you',
    url: 'https://cip.philjobnet.gov.ph/?post_type=careers',
    source: 'Department of Labor and Employment',
    summary:
      'Careerinfo PH, from the Department of Labor and Employment, has short profiles of jobs in the Philippines. Each one explains what the work involves, the course or training you need, what the schooling costs and the usual pay. Pick a few that interest you and talk them over with your guidance office.',
  },
  {
    key: 'uncertainty',
    title: 'When the future feels uncertain',
    url: 'https://www.unicef.org/cambodia/stories/five-tips-young-people-feeling-anxious',
    source: 'UNICEF',
    summary:
      'Not knowing what comes next, like results or plans after senior high, can make anyone uneasy. These five tips come from Voices of Youth, UNICEF’s site for young people: breathe slowly, talk with someone you trust, look after your sleep and meals, and plan early for things you know are coming, like a test or a deadline.',
  },
  // ---- Coping (C4) ----
  {
    key: 'breathing',
    title: 'Slow breathing for stressful moments',
    url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/',
    source: 'NHS',
    summary:
      'A simple breathing exercise you can do anywhere, sitting or standing. Breathe in gently through your nose and out through your mouth, counting slowly to five each way. It helps most when you practise it every day.',
  },
  {
    key: 'grounding',
    title: 'Grounding: coming back to the present',
    url: 'https://www.who.int/publications/i/item/9789240003927',
    source: 'World Health Organization',
    summary:
      'When stress pulls your thoughts away, grounding helps you notice where you are right now: your feet on the floor, your breathing, what you can see and hear. This free illustrated guide teaches it step by step, with short audio exercises.',
  },
  {
    key: 'sleep-routine',
    title: 'Sleep and routine',
    url: 'https://www.unicef.org/eca/stories/why-does-my-teenager-seem-so-tired',
    source: 'UNICEF',
    summary:
      'Most teenagers need eight to ten hours of sleep, and it is normal for your body clock to shift later during your teens. This UNICEF page is written for parents, but its ideas work for you too: go to bed at the same time each day, use your bedroom for sleep, and keep your phone out of it at night.',
  },
  {
    key: 'physical-activity',
    title: 'Move a little: short activity to ease stress',
    url: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity',
    source: 'World Health Organization',
    summary:
      'Moving your body, even a short walk or some stretching, can help with stress and lift your mood. The World Health Organization explains how much activity young people need and why every bit of movement counts.',
  },
  {
    key: 'trusted-person',
    title: 'Talking to someone you trust',
    url: 'https://www.unicef.org/bulgaria/en/stories/lets-talk-about-mental-health',
    source: 'UNICEF',
    summary:
      'Asking for help can feel hard, but talking to someone you trust, like a family member, a teacher or a friend, can make a real difference. Young people wrote this page with UNICEF, and it has ideas for what to say when you do not know how to start.',
  },
  {
    key: 'screen-breaks',
    title: 'Short breaks from screens',
    url: 'https://www.unicef.org/stories/5-ways-better-mental-health-online',
    source: 'UNICEF',
    summary:
      'Notice how your phone and social media make you feel, and take a break when they bring you down. UNICEF’s five tips include avoiding doomscrolling, muting accounts that upset you, and spending time with people offline.',
  },
]);
