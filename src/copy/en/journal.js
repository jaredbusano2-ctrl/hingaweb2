// Phase 12 copy: the journal (1.3.2.6). The notes from the student's own check-ins, shown only
// after a 6-digit code from their email, for 10 minutes.
export const journalCopy = {
  chip: 'Private to your account • Only you can see this',
  title: 'My journal',
  lead: 'The notes you added to your check-ins. Only you can read them.',
  openUntil: 'Open until {time}. After that, it asks for a new code.',
  entryDate: 'Note from {date}',
  empty: {
    title: 'No notes yet',
    body: 'Notes you add to a check-in will show here.',
    action: 'Start a check-in',
  },
  locked: {
    title: 'Your journal is locked',
    body: 'To read your notes, enter a code we send to {email}. It stays open for 10 minutes.',
    send: 'Send me a code',
  },
  code: {
    submit: 'Open my journal',
    back: 'Cancel',
  },
  footer: 'Staff at the school cannot open your journal.',
};
