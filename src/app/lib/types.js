/**
 * Core type definitions for Cascado.
 * All data structures used across the app are defined here.
 */

/**
 * @typedef {'sleek' | 'poppy'} Theme
 * @typedef {'days' | 'weeks' | 'months'} ZoomLevel
 */

/**
 * Lightweight metadata for a timeline (stored in the index).
 * @typedef {Object} TimelineMeta
 * @property {string} id
 * @property {string} name
 * @property {string} lastEdited - ISO string
 * @property {string} theme - 'sleek' or 'poppy'
 * @property {number} taskCount
 */

/**
 * A single task on the timeline.
 * @typedef {Object} Task
 * @property {string} id
 * @property {string} name
 * @property {string} startDate - ISO date string (YYYY-MM-DD)
 * @property {number} duration - in days
 * @property {string} color - hex color for the bar
 * @property {string|null} dependsOn - id of the predecessor task (Finish-to-Start)
 */

/**
 * Full data for a single timeline.
 * @typedef {Object} TimelineData
 * @property {Task[]} tasks
 */

// We export nothing — this file is for JSDoc type reference only.
// Import types via: /** @type {import('./types').Task} */
export {};
