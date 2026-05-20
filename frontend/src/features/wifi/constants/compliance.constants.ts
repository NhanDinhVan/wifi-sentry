/** Tailwind text-colour class for each compliance severity level. */
export const SEVERITY_COLOR: Record<string, string> = {
  CRITICAL: 'text-red-600',
  HIGH: 'text-orange-500',
  MEDIUM: 'text-yellow-500',
  LOW: 'text-blue-500',
  INFO: 'text-zinc-500',
};

/**
 * Tailwind classes for the severity-weighted finding card (left border + subtle background).
 * INFO gets a neutral border; CRITICAL through LOW get a coloured left border and a tinted bg.
 */
export const SEVERITY_CARD_CLASS: Record<string, string> = {
  CRITICAL: 'border-l-4 border-l-red-500 bg-red-50 dark:bg-red-950/20',
  HIGH: 'border-l-4 border-l-orange-400 bg-orange-50/60 dark:bg-orange-950/15',
  MEDIUM: 'border-l-4 border-l-yellow-400 bg-yellow-50/60 dark:bg-yellow-950/15',
  LOW: 'border-l-4 border-l-blue-400 bg-blue-50/60 dark:bg-blue-950/15',
  INFO: 'border-l-4 border-l-zinc-300 dark:border-l-zinc-600',
};

/** Human-readable label for each compliance standard identifier. */
export const STANDARD_LABEL: Record<string, string> = {
  NIST_SP_800_153: 'NIST SP 800-153',
  WPA3: 'WPA3',
};
