/**
 * Simple timestamp utility for console logging
 * Format: HH:MM:SS.mmm (like Python version)
 */

/**
 * Get current timestamp in format HH:MM:SS.mmm
 */
export function ts(): string {
  return new Date().toISOString().substring(11, 23);
}

/**
 * Format a Date object to HH:MM:SS.mmm
 */
export function formatTimestamp(date: Date): string {
  return date.toISOString().substring(11, 23);
}
