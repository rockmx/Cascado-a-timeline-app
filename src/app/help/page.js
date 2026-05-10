'use client';

import { useRouter } from 'next/navigation';
import HelpButton from '../components/HelpButton/HelpButton';
import styles from './help.module.css';

/**
 * US-27: Help page — Manual & Release Notes.
 *
 * The floating "?" button on every screen links here.
 * Contains:
 * 1. A quick-start manual explaining how to use Cascado
 * 2. Keyboard shortcuts reference
 * 3. Release notes / changelog
 */
export default function HelpPage() {
  const router = useRouter();

  return (
    <div className={styles.helpPage}>
      {/* ── Header ── */}
      <header className={styles.header}>
        <div className={styles.backRow}>
          <button
            className={styles.backBtn}
            onClick={() => router.back()}
            aria-label="Go back"
          >
            ← Back
          </button>
          <span className={styles.logo}>Cascado</span>
        </div>
        <h1 className={styles.pageTitle}>Help & Manual</h1>
        <p className={styles.pageSubtitle}>
          Everything you need to know about using Cascado.
        </p>
      </header>

      {/* ── Quick Start Manual ── */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <span className={styles.sectionIcon}>📖</span>
          Quick Start
        </h2>
        <div className={styles.manualList}>
          <div className={styles.manualItem}>
            <span className={styles.manualStep}>1</span>
            <div className={styles.manualContent}>
              <h3>Create a Timeline</h3>
              <p>
                From the Dashboard, click &quot;Start from Scratch&quot; to build manually,
                or &quot;Paste Your Brief&quot; to let AI generate one for you.
              </p>
            </div>
          </div>
          <div className={styles.manualItem}>
            <span className={styles.manualStep}>2</span>
            <div className={styles.manualContent}>
              <h3>Add Tasks</h3>
              <p>
                Click the &quot;+ Add Task&quot; button at the bottom of the timeline board.
                Enter a name, start date, and duration in days, then click &quot;Add&quot;.
              </p>
            </div>
          </div>
          <div className={styles.manualItem}>
            <span className={styles.manualStep}>3</span>
            <div className={styles.manualContent}>
              <h3>Drag to Reschedule</h3>
              <p>
                Click and drag any task bar left or right to change its start date.
                The bar snaps to the nearest day on the grid.
              </p>
            </div>
          </div>
          <div className={styles.manualItem}>
            <span className={styles.manualStep}>4</span>
            <div className={styles.manualContent}>
              <h3>Resize to Change Duration</h3>
              <p>
                Hover over the right edge of a task bar until you see the resize cursor.
                Drag left or right to shorten or extend the task.
              </p>
            </div>
          </div>
          <div className={styles.manualItem}>
            <span className={styles.manualStep}>5</span>
            <div className={styles.manualContent}>
              <h3>Edit Task Names</h3>
              <p>
                Click on a task&apos;s name text to edit it inline.
                Press Enter to save or Escape to cancel.
              </p>
            </div>
          </div>
          <div className={styles.manualItem}>
            <span className={styles.manualStep}>6</span>
            <div className={styles.manualContent}>
              <h3>Delete Tasks</h3>
              <p>
                Hover over a task bar and click the ✕ button, or select a task
                and press the Delete key on your keyboard.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Keyboard Shortcuts ── */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <span className={styles.sectionIcon}>⌨️</span>
          Keyboard Shortcuts
        </h2>
        <table className={styles.shortcutTable}>
          <thead>
            <tr>
              <th>Key</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><span className={styles.kbd}>Enter</span></td>
              <td>Edit the selected task&apos;s name</td>
            </tr>
            <tr>
              <td><span className={styles.kbd}>Delete</span> / <span className={styles.kbd}>Backspace</span></td>
              <td>Delete the selected task</td>
            </tr>
            <tr>
              <td><span className={styles.kbd}>Escape</span></td>
              <td>Cancel editing a task name</td>
            </tr>
            <tr>
              <td><span className={styles.kbd}>Tab</span></td>
              <td>Move focus to the next task bar</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* ── Release Notes ── */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <span className={styles.sectionIcon}>🚀</span>
          Release Notes
        </h2>
        <div className={styles.releaseList}>
          <div className={styles.releaseItem}>
            <span className={styles.releaseVersion}>v0.3</span>
            <div className={styles.releaseContent}>
              <h3>Editor Core</h3>
              <p>
                Interactive Gantt-style timeline board with drag to reschedule,
                resize to change duration, inline name editing, single-click editing,
                keyboard delete support, and smooth entrance/exit animations.
              </p>
              <p className={styles.releaseDate}>May 2026</p>
            </div>
          </div>
          <div className={styles.releaseItem}>
            <span className={styles.releaseVersion}>v0.2</span>
            <div className={styles.releaseContent}>
              <h3>Dashboard</h3>
              <p>
                Timeline card grid, create/rename/duplicate/delete timelines,
                auto-save to LocalStorage, empty state with dual CTAs,
                and the floating help button.
              </p>
              <p className={styles.releaseDate}>May 2026</p>
            </div>
          </div>
          <div className={styles.releaseItem}>
            <span className={styles.releaseVersion}>v0.1</span>
            <div className={styles.releaseContent}>
              <h3>Foundation</h3>
              <p>
                Project scaffolding, design system (Sleek + Poppy themes),
                Inter typography, glassmorphism utilities, and CSS Modules architecture.
              </p>
              <p className={styles.releaseDate}>May 2026</p>
            </div>
          </div>
        </div>
      </section>

      <HelpButton />
    </div>
  );
}
