// Phase 12 copy: the journal (1.3.2.6). The notes from the student's own check-ins, shown only
// after a 6-digit code of its own from their email (Dec 2026, decision 3). {minutes} is the unlock
// window from the database (journal_unlock_minutes()); it is never written out here.
export const journalCopy = {
  chip: 'Private to your account • Only you can see this',
  title: 'My journal',
  lead: 'The notes you added to your check-ins. Only you can read them.',
  openUntil:
    'Open in this tab until {time}. It locks again after that, or when you close the tab or log out.',
  entryDate: 'Note from {date}',
  empty: {
    title: 'No notes yet',
    body: 'Notes you add to a check-in will show here.',
    action: 'Start a check-in',
  },
  locked: {
    title: 'Your journal is locked',
    body: 'Your journal asks for a code of its own, even right after you log in. We send it to {email}, and your journal then stays open in this tab for {minutes} minutes.',
    send: 'Send me a code',
    // Dec 2026 Phase 2: opened right after log in, the log-in code went out less than a minute ago
    sendIn: {
      one: 'Send me a code in 1 second',
      other: 'Send me a code in {seconds} seconds',
    },
    wait: 'We can send one code a minute, and the last one went out less than a minute ago. Ask for your journal code when the timer ends.',
  },
  code: {
    submit: 'Open my journal',
    back: 'Cancel',
    // journal_unlock() refused: the code came before this request, or another tab used the request
    stale: 'That code cannot open your journal. Ask for a new code, then enter it here.',
  },
  footer: 'Staff at the school cannot open your journal.',
};
