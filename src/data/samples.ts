import type { SampleRequest } from '../types/brief';

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'vague-bakery',
    label: 'Vague Client Email',
    shortDesc: 'Classic ambiguous email with missing scope & budget',
    text: `Hi there,

We are opening a second bakery location soon and need a fresh, modern website that really stands out. Our old site feels dated and doesn't work great on phones.

People should be able to browse our cakes, place custom orders easily, and maybe check out catering packages. We also want it to rank well on Google and feel warm and inviting.

Can you make it fast and simple for our staff to update prices whenever we change the menu? We don't have all the photos yet, so we'll send those over when ready. Let me know how soon you can get this live and roughly what it would cost.

Thanks,
Maya`,
  },
  {
    id: 'clear-saas',
    label: 'Detailed Web Brief',
    shortDesc: 'Mostly clear project with defined scope, deadline & budget',
    text: `Project: B2B Invoice Reminder Web App (MVP)

We are a small accounting firm serving 140 local trade businesses. We need a responsive web application built for our clients' office administrators so they can track overdue invoices and send automated email reminders.

Confirmed MVP requirements:
1. CSV upload for weekly invoice exports (columns: client name, email, invoice number, amount due, due date).
2. Dashboard table showing Paid, Due Soon, and Overdue invoices with filtering by status.
3. One-click email reminder button using 3 editable reminder templates (friendly nudge, 7-day overdue, final notice).
4. Admin login with email and password for up to 5 firm staff members.

Deliverables expected:
- Working deployed web application
- Basic user guide PDF for our staff
- Source code handover in our GitHub repository

Constraints:
- Hard launch deadline: May 15, 2027 (before end-of-quarter billing cycle).
- Budget cap: $9,500 USD fixed price.
- Must work cleanly on desktop Chrome and Safari; mobile is secondary.

Open notes:
We still need to decide which email provider to connect and whether reminders should include a direct payment link later.`,
  },
  {
    id: 'missing-details',
    label: 'Short Chat Message',
    shortDesc: 'Incomplete request missing key project decisions',
    text: `Hey, my friend recommended you. I want to build an app for local dog walkers where owners can book walks and see updates. Needs to look super clean and be ready for a pitch demo. Let's talk price once you have a rough idea. Send over your plan!`,
  },
];
