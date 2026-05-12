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
  return date.toISOString().split('T')[0];
}

/**
 * Get today's date as YYYY-MM-DD.
 */
export function today() {
  return formatDate(new Date());
}

/**
 * Add days to a date string, return new YYYY-MM-DD string.
 */
export function addDays(dateStr, days) {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

/**
 * Calculate the number of days between two date strings.
 * A positive result means dateB is after dateA.
 */
export function daysBetween(dateA, dateB) {
  const a = new Date(dateA);
  const b = new Date(dateB);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}
/**
 * Check if a YYYY-MM-DD date string is a weekend (Sat or Sun).
 */
export function isWeekend(dateStr) {
  // Use UTC components to avoid timezone shift issues with YYYY-MM-DD strings
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const dayOfWeek = date.getDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}
