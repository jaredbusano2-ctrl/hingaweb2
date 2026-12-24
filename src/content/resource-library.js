// HingaWeb resource library (user request, 2026-12-24). The team writes these guides; the
// guidance office only approves them (Phase 15: an approved guide is published, every other guide
// is a draft). Each guide links to one public page, chosen from public bodies (WHO, UNICEF, NHS,
// government offices) and university student services. Every link was opened in a browser on
// 24 December 2026.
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
    url: 'https://www.qld.gov.au/youth/looking-after-your-mental-health/managing-your-thoughts/exam-stress',
    source: 'Queensland Government',
    summary:
      'Feeling nervous before exams is very common. This page has study ideas, like breaking topics into small tasks and taking short breaks, and tips for sleep, food and the morning of the exam.',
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
    url: 'https://www.nhs.uk/every-mind-matters/lifes-challenges/money-worries-mental-health/',
    source: 'NHS',
    summary:
      'Worries about money at home can make it hard to focus on school. This page has ways to look after yourself when money is tight, and explains why it helps to talk about it with someone you trust.',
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
    url: 'https://www.qld.gov.au/youth/relationships-safety-sexuality/family-relationships-care',
    source: 'Queensland Government',
    summary:
      'Arguments, changes and pressure at home happen in many families. This page has ideas for easing tension and telling your family how you feel. If someone at home is hurting you or you do not feel safe, call one of the help lines on this site right away.',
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
    url: 'https://nationalcareers.service.gov.uk/explore-careers',
    source: 'National Careers Service (UK)',
    summary:
      'Browse job profiles to see what people do each day and what training they need. If you are not sure where to start, answer a few questions about your interests to find areas to explore. Pay and training details are for the UK, so check local options with your guidance office.',
  },
  {
    key: 'uncertainty',
    title: 'When the future feels uncertain',
    url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-deal-with-change/',
    source: 'NHS',
    summary:
      'Not knowing what comes next, like results or plans after senior high, can keep your mind busy. This page has ten small things to try, such as focusing on the next few days, noticing what is going well, and talking with someone you trust.',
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
    url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/',
    source: 'NHS',
    summary:
      'Going to bed and waking up at about the same time each day helps your body know when it is time to sleep. This page has six small habits to try, like a calm routine before bed and putting your phone away an hour before you sleep.',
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
