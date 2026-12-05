// Copy sections added by Phases 03 onward. Each phase replaces this file with one more line.
import { publicCopy } from './public.js';
import { assentCopy, waitingCopy } from './assent.js';
import { checkinCopy, crisisCopy } from './checkin.js';
import { trendsCopy, resourcesCopy } from './trends.js';
import { requestCopy } from './request.js';
import { guidanceCopy } from './guidance.js';
import { adminCopy } from './admin.js';
import { journalCopy } from './journal.js';

export const sections = {
  public: publicCopy,
  assent: assentCopy,
  waiting: waitingCopy,
  checkin: checkinCopy,
  crisis: crisisCopy,
  trends: trendsCopy,
  resources: resourcesCopy,
  request: requestCopy,
  guidance: guidanceCopy,
  admin: adminCopy,
  journal: journalCopy,
};
