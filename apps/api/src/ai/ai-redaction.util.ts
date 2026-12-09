const REDACTION_PATTERNS: Array<{ label: string; regex: RegExp; replacement: string }> = [
  {
    label: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    label: 'phone',
    regex: /(?:\+?265|0)(?:88|99|98|77|31)\d{7}\b|\+\d{1,3}[\s-]?\d{6,12}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    label: 'secret',
    regex: /\b(?:Bearer\s+[A-Za-z0-9._-]+|whsec_[A-Za-z0-9]+|sk_[A-Za-z0-9_]+|AIza[0-9A-Za-z_-]{20,})\b/g,
    replacement: '[REDACTED_SECRET]',
  },
  {
    label: 'card',
    regex: /\b(?:\d[ -]*?){13,19}\b/g,
    replacement: '[REDACTED_CARD]',
  },
];

export function redactPiiAndSecrets(input: string): {
  sanitized: string;
  redactedCount: number;
  redactedTypes: string[];
} {
  let sanitized = input;
  let redactedCount = 0;
  const redactedTypes = new Set<string>();

  for (const rule of REDACTION_PATTERNS) {
    sanitized = sanitized.replace(rule.regex, () => {
      redactedCount += 1;
      redactedTypes.add(rule.label);
      return rule.replacement;
    });
  }

  return {
    sanitized,
    redactedCount,
    redactedTypes: Array.from(redactedTypes),
  };
}
