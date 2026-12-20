export interface ChallengeQuestion {
  id: string;
  category: 'Missing' | 'Unclear' | 'Confirmed';
  scenarioLabel: string;
  clientExcerpt: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const CHALLENGE_QUESTIONS: ChallengeQuestion[] = [
  {
    id: 'qc-1',
    category: 'Missing',
    scenarioLabel: 'Local Bakery Website',
    clientExcerpt:
      '“We need a new website so people can browse our cakes and send custom order inquiries. Can you make it look warm and work smoothly on phones? Let us know when it can go live.”',
    prompt: 'Which critical project detail is completely missing from this message?',
    options: [
      'Whether customers will browse cakes on the site',
      'Mobile phone compatibility requirement',
      'Budget range and target launch deadline',
      'The overall tone of the website design',
    ],
    correctIndex: 2,
    explanation:
      'The client confirmed cake browsing, mobile support, and a warm tone—but never gave a budget or hard launch date, both essential before quoting or scheduling.',
  },
  {
    id: 'qc-2',
    category: 'Unclear',
    scenarioLabel: 'Online Booking App',
    clientExcerpt:
      '“We want a fast, modern booking system that is super easy for our customers and staff to use. Needs to connect with whatever tools we already have.”',
    prompt: 'Which phrase is the clearest example of an unclear requirement that needs follow-up?',
    options: [
      '“connect with whatever tools we already have”',
      '“booking system”',
      '“for our customers and staff”',
      'The client wants both customers and staff included',
    ],
    correctIndex: 0,
    explanation:
      '“Whatever tools we already have” hides potentially huge integration work. You must ask the client to name every calendar, CRM, or payment tool before estimating.',
  },
  {
    id: 'qc-3',
    category: 'Confirmed',
    scenarioLabel: 'Invoice Reminder Tool',
    clientExcerpt:
      '“Please build an admin dashboard for up to 5 staff members that imports weekly CSV exports and sends email reminders for overdue invoices. Hard deadline: May 15.”',
    prompt: 'Which requirement below is clearly confirmed by the client?',
    options: [
      'Which email provider (e.g., SendGrid or Gmail) to integrate',
      'Support for up to 5 staff members and weekly CSV imports',
      'Whether clients can pay directly inside the email',
      'The total fixed project budget in USD',
    ],
    correctIndex: 1,
    explanation:
      'The staff limit (5), CSV import workflow, overdue reminders, and May 15 deadline are explicitly stated. The email provider, payment link, and budget were not mentioned.',
  },
  {
    id: 'qc-4',
    category: 'Missing',
    scenarioLabel: 'Portfolio Redesign',
    clientExcerpt:
      '“We want to redesign our architecture studio site with 8 project case studies and a contact form. Needs to feel minimalist and load quickly before our exhibition.”',
    prompt: 'What important delivery dependency is missing from this client request?',
    options: [
      'The number of project case studies to display',
      'Whether a contact form is needed',
      'Who is providing the project photos, copywriting, and hosting access',
      'The studio’s industry (architecture)',
    ],
    correctIndex: 2,
    explanation:
      'Projects routinely stall waiting on client assets. Clarifying who supplies final images, case study text, and domain/hosting credentials prevents scope creep and delays.',
  },
  {
    id: 'qc-5',
    category: 'Unclear',
    scenarioLabel: 'Mobile Fitness App',
    clientExcerpt:
      '“The app should look clean like top fitness brands and support simple social sharing so users stay motivated. We’ll talk about exact pricing after you send a rough plan.”',
    prompt: 'How should a freelancer classify “simple social sharing” inside BriefReady?',
    options: [
      'Confirmed — build full friend feeds, likes, and DMs immediately',
      'Unclear — ask whether it means sharing a link/image or an in-app feed',
      'Missing — ignore it because the client didn’t give a budget',
      'Out of scope — remove it from the brief without asking',
    ],
    correctIndex: 1,
    explanation:
      '“Simple social sharing” could mean a native share sheet link or a full community feed. Marking it Unclear with the original quote lets the client clarify exact expectations.',
  },
];

export function scoreChallengeAnswers(
  questions: ChallengeQuestion[],
  selectedAnswers: Record<string, number>
): { correct: number; total: number; percentage: number } {
  const total = questions.length;
  const correct = questions.reduce((sum, q) => {
    return sum + (selectedAnswers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
  return { correct, total, percentage };
}
