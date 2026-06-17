/**
 * Pure utility functions for Cascado.
 * No side effects, no UI, no state — just helpers.
 */

/**
 * Generate a short unique ID (8 chars).
 */
export function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(36).substring(2, 10);
}

/**
 * Format a date string to a human-readable relative time.
 * e.g., "just now", "2h ago", "3d ago"
 */
export function timeAgo(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Curated task bar colors for the timeline.
 */
export const TASK_COLORS = [
  '#2f81f7', // blue
  '#238636', // green
  '#a371f7', // purple
  '#f778ba', // pink
  '#f0883e', // orange
  '#1f6feb', // dark blue
  '#3fb950', // light green
  '#d29922', // amber
];

/**
 * Pick a task color based on the task's index.
 */
export function getTaskColor(index) {
  return TASK_COLORS[index % TASK_COLORS.length];
}

/**
 * Format a date to YYYY-MM-DD string.
 */
export function formatDate(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Get today's date as YYYY-MM-DD in local time.
 */
export function today() {
  return formatDate(new Date());
}

/**
 * Parse a YYYY-MM-DD date string as a UTC Date object.
 */
export function parseUTCDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Format a Date object using UTC components to a YYYY-MM-DD string.
 */
export function formatUTCDate(date) {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Add days to a date string, return new YYYY-MM-DD string.
 */
export function addDays(dateStr, days) {
  const date = parseUTCDate(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  return formatUTCDate(date);
}

/**
 * Calculate the number of days between two date strings.
 * A positive result means dateB is after dateA.
 */
export function daysBetween(dateA, dateB) {
  const a = parseUTCDate(dateA);
  const b = parseUTCDate(dateB);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Add working days (skipping Sat/Sun) to a date string, return new YYYY-MM-DD string.
 */
export function addWorkingDays(dateStr, days) {
  const date = parseUTCDate(dateStr);
  let added = 0;
  while (added < days) {
    date.setUTCDate(date.getUTCDate() + 1);
    const dayOfWeek = date.getUTCDay();
    // Skip Saturday (6) and Sunday (0)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      added++;
    }
  }
  return formatUTCDate(date);
}

/**
 * Calculate the number of working days (skipping Sat/Sun) between two date strings.
 */
export function workingDaysBetween(dateA, dateB) {
  const start = parseUTCDate(dateA);
  const end = parseUTCDate(dateB);
  let count = 0;
  
  // If start date is after end date, return negative working days
  const isNegative = end < start;
  const a = isNegative ? parseUTCDate(dateB) : parseUTCDate(dateA);
  const b = isNegative ? parseUTCDate(dateA) : parseUTCDate(dateB);
  
  const curr = new Date(a);
  while (curr < b) {
    const dayOfWeek = curr.getUTCDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
    curr.setUTCDate(curr.getUTCDate() + 1);
  }
  
  return isNegative ? -count : count;
}

/**
 * Check if a YYYY-MM-DD date string is a weekend (Sat or Sun).
 */
export function isWeekend(dateStr) {
  const date = parseUTCDate(dateStr);
  const dayOfWeek = date.getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}
