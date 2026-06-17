/**
 * Timeline Templates for Cascado.
 * Each template defines a name, emoji, description, settings overrides,
 * and a function to generate tasks with dates relative to "today".
 */

import { generateId, addDays, addWorkingDays, getTaskColor, formatUTCDate } from './utils';

/**
 * Helper: get today's date in UTC as YYYY-MM-DD.
 */
function todayUTC() {
  const now = new Date();
  return formatUTCDate(now);
}

/**
 * Helper: get next Monday from today (or today if it is Monday).
 */
function nextMonday() {
  const now = new Date();
  const day = now.getUTCDay(); // 0=Sun, 1=Mon, ...
  const daysUntilMonday = day === 0 ? 1 : day === 1 ? 0 : 8 - day;
  now.setUTCDate(now.getUTCDate() + daysUntilMonday);
  return formatUTCDate(now);
}

// ─── Template Definitions ────────────────────────────────────────────

export const TEMPLATES = [
  {
    id: 'product-release',
    name: 'Product Release Roadmap',
    emoji: '🚀',
    description: 'Ship a product with Develop, Test & Launch swimlanes. Working days mode enabled.',
    tags: ['3 Swimlanes', '9 Tasks', 'Working Days'],
    accentColor: '#2f81f7',
    settings: {
      showWeekends: false,
      workingDaysMode: true,
      barShape: 'rounded',
      barHeight: 'normal',
      labelPosition: 'inside',
      showDurationLabel: true,
      highlightCriticalPath: true,
      showDependencyLines: true,
      timelineEmoji: '🚀',
    },
    generateTasks: () => {
      const start = nextMonday();
      let colorIdx = 0;
      const task = (name, swimlane, offsetDays, duration, dependsOn = null) => {
        const t = {
          id: generateId(),
          name,
          swimlane,
          startDate: addWorkingDays(start, offsetDays),
          duration,
          color: getTaskColor(colorIdx++),
          progress: 0,
          dependsOn,
        };
        return t;
      };

      const t1 = task('Prototype',           'Develop', 0,  5);
      const t2 = task('Beta Development',    'Develop', 4,  8);
      const t3 = task('Version 1.0',         'Develop', 12, 10);
      const t4 = task('Performance Testing', 'Test',    3,  4);
      const t5 = task('Beta Testing',        'Test',    7,  5, [t2.id]);
      const t6 = task('QA — Version 1.0',    'Test',    18, 5, [t3.id]);
      const t7 = task('GTM Strategy',        'Launch',  0,  6);
      const t8 = task('Press Release',       'Launch',  6,  3);
      const t9 = task('V 1.0 Launch',        'Launch',  23, 2, [t6.id]);

      return [t1, t2, t3, t4, t5, t6, t7, t8, t9];
    },
  },
  {
    id: 'strategic-roadmap',
    name: 'Strategic Business Roadmap',
    emoji: '🎯',
    description: 'Multi-team strategic plan with Milestones, Sales, Product & Marketing lanes.',
    tags: ['4 Swimlanes', '16 Tasks', 'Milestones'],
    accentColor: '#e74c3c',
    settings: {
      showWeekends: true,
      workingDaysMode: false,
      barShape: 'pill',
      barHeight: 'normal',
      labelPosition: 'above',
      showDurationLabel: false,
      highlightCriticalPath: false,
      showDependencyLines: true,
      timelineEmoji: '🎯',
      dependencyStyle: 'right-angle',
    },
    generateTasks: () => {
      const start = todayUTC();
      let colorIdx = 0;
      const task = (name, swimlane, offsetDays, duration, opts = {}) => ({
        id: generateId(),
        name,
        swimlane,
        startDate: addDays(start, offsetDays),
        duration,
        color: getTaskColor(colorIdx++),
        progress: 0,
        dependsOn: opts.dependsOn || null,
        isMilestone: opts.isMilestone || false,
      });

      // Milestone
      const m1 = task('V.0.0.2 Release',      'Key Dates', 14,  0, { isMilestone: true });
      const m2 = task('Funding Deadline',      'Key Dates', 60,  0, { isMilestone: true });
      const m3 = task('V2 Release',            'Key Dates', 150, 0, { isMilestone: true });

      // Sales
      const s1 = task('Connect Distribution',  'Sales',  7,   35);
      const s2 = task('Engage Key Hires',      'Sales',  20,  28);
      const s3 = task('Define Sales Territory', 'Sales',  55,  30);
      const s4 = task('Profit Opportunities',  'Sales',  120, 25);

      // Product
      const p1 = task('Implement ERP Protocols', 'Product', 15, 30);
      const p2 = task('SAML Single Sign-On',     'Product', 45, 20);
      const p3 = task('Live Chat',               'Product', 80, 15);
      const p4 = task('Analytics Dashboard',     'Product', 30, 25);

      // Marketing
      const k1 = task('Influencer Partnership',  'Marketing', 50,  30);
      const k2 = task('User Interviews',         'Marketing', 70,  25);
      const k3 = task('Lead Gen Strategies',     'Marketing', 110, 30);
      const k4 = task('Industry Outlook',        'Marketing', 160, 20);
      const k5 = task('Content Campaign',        'Marketing', 0,   40);

      return [m1, m2, m3, s1, s2, s3, s4, p1, p2, p3, p4, k1, k2, k3, k4, k5];
    },
  },
  {
    id: 'marketing-campaign',
    name: 'Marketing Campaign Rollout',
    emoji: '📣',
    description: 'Full campaign plan with Content, PR, Social Media & Advertising tracks.',
    tags: ['4 Swimlanes', '12 Tasks', 'Dependencies'],
    accentColor: '#a371f7',
    settings: {
      showWeekends: true,
      workingDaysMode: false,
      barShape: 'rounded',
      barHeight: 'comfortable',
      labelPosition: 'inside',
      showDurationLabel: true,
      highlightCriticalPath: true,
      showDependencyLines: true,
      timelineEmoji: '📣',
      dependencyStyle: 'curved',
    },
    generateTasks: () => {
      const start = nextMonday();
      let colorIdx = 0;
      const task = (name, swimlane, offsetDays, duration, dependsOn = null) => ({
        id: generateId(),
        name,
        swimlane,
        startDate: addDays(start, offsetDays),
        duration,
        color: getTaskColor(colorIdx++),
        progress: 0,
        dependsOn,
      });

      // Content Creation
      const c1 = task('Brand Guidelines',      'Content Creation', 0,  7);
      const c2 = task('Copywriting',           'Content Creation', 5,  10);
      const c3 = task('Video Production',      'Content Creation', 10, 14);

      // PR & Events
      const pr1 = task('Press Kit',            'PR & Events', 7,   5, [c1.id]);
      const pr2 = task('Media Outreach',       'PR & Events', 14,  10);
      const pr3 = task('Launch Event',         'PR & Events', 35,  3,  [pr2.id]);

      // Social Media
      const sm1 = task('Channel Setup',        'Social Media', 0,   5);
      const sm2 = task('Content Calendar',     'Social Media', 5,   7, [sm1.id]);
      const sm3 = task('Campaign Execution',   'Social Media', 14,  21, [sm2.id]);

      // Advertising
      const a1 = task('Ad Creatives',          'Advertising', 7,   10, [c1.id]);
      const a2 = task('Paid Media Launch',     'Advertising', 18,  14, [a1.id]);
      const a3 = task('Performance Analysis',  'Advertising', 35,  7,  [a2.id]);

      return [c1, c2, c3, pr1, pr2, pr3, sm1, sm2, sm3, a1, a2, a3];
    },
  },
];
