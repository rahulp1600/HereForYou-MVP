export const INDIAN_EMERGENCY_RESOURCES = [
  {
    name: "Tele-MANAS (Govt. of India 24/7)",
    number: "14416",
    alternate: "1800-89-14416",
    description: "Free, confidential 24/7 mental health support in 20+ languages.",
  },
  {
    name: "KIRAN Mental Health Helpline",
    number: "1800-599-0019",
    description: "24/7 toll-free national mental health rehabilitation & crisis helpline.",
  },
  {
    name: "National Emergency Number",
    number: "112",
    description: "Immediate emergency response across India.",
  },
];

// Conservative, high-specificity patterns to avoid false positives on everyday idioms
// while reliably flagging explicit self-harm or suicidal ideation.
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

/**
 * Deterministically checks whether a message contains explicit crisis/self-harm indicators.
 * Kept intentionally conservative and separate from LLM inference so safety guidance
 * does not depend on an external model or network call.
 *
 * @param {string} text
 * @returns {{ isCrisis: boolean, matchedTrigger: boolean }}
 */
export function detectCrisisMessage(text) {
  if (typeof text !== "string" || !text.trim()) {
    return { isCrisis: false, matchedTrigger: false };
  }

  const normalized = text.trim();
  const matched = CRISIS_PATTERNS.some((pattern) => pattern.test(normalized));
  return {
    isCrisis: matched,
    matchedTrigger: matched,
  };
}

export function buildCrisisResponsePayload() {
  return {
    crisisDetected: true,
    reply:
      "It sounds like you may be going through a really painful moment. Please know you do not have to carry this alone. I am an AI companion and cannot provide crisis intervention or replace professional care—please reach out right now to someone you trust or contact a free, confidential helpline listed below.",
    safetyResources: INDIAN_EMERGENCY_RESOURCES,
  };
}
