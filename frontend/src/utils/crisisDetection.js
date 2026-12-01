export const INDIAN_EMERGENCY_RESOURCES = [
  {
    name: "Tele-MANAS (Govt. of India 24/7)",
    number: "14416",
    alternate: "1800-89-14416",
    description: "Free, confidential 24/7 mental health support across India.",
  },
  {
    name: "KIRAN Mental Health Helpline",
    number: "1800-599-0019",
    description: "24/7 toll-free national mental health crisis & support line.",
  },
  {
    name: "National Emergency Number",
    number: "112",
    description: "Immediate emergency medical, police, or fire assistance.",
  },
];

const CRISIS_PATTERNS = [
  /\bkill\s+myself\b/i,
  /\bend\s+my\s+life\b/i,
  /\btake\s+my\s+(own\s+)?life\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bwish\s+i\s+was\s+dead\b/i,
  /\bwish\s+i\s+were\s+dead\b/i,
  /\bsuicid(e|al)\b/i,
  /\bself[- ]?harm\b/i,
  /\bhurt\s+myself\b/i,
  /\bcut(ting)?\s+myself\b/i,
  /\b(no|any)\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\bcan'?t\s+go\s+on\s+living\b/i,
];

export function detectCrisisRisk(text) {
  if (typeof text !== "string" || !text.trim()) return false;
  return CRISIS_PATTERNS.some((pattern) => pattern.test(text.trim()));
}
