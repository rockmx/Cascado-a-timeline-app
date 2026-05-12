'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { timeAgo, TASK_COLORS } from '../../lib/utils';
import { safeGetItem } from '../../lib/storage';
import styles from './TimelineCard.module.css';

/**
 * US-02: A single timeline card on the Dashboard.
 * US-03: Context menu for rename, duplicate, delete.
 * 
 * Props-down, events-up: receives data and callbacks, owns no global state.
 *
 * @param {Object} props
 * @param {Object} props.timeline - The timeline metadata (id, name, lastEdited, theme, taskCount)
 * @param {Function} props.onRename - Called with (id, newName) when user renames
 * @param {Function} props.onDuplicate - Called with (id) when user duplicates
 * @param {Function} props.onDelete - Called with (id) when user clicks delete
 * @param {Function} props.onClick - Called with (id) when user clicks the card to open it
 */
export default function TimelineCard({ timeline, onRename, onDuplicate, onDelete, onClick }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(timeline.name);
  const menuRef = useRef(null);
  const inputRef = useRef(null);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function handler(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  // Focus input when renaming
  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isRenaming]);

  const submitRename = () => {
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== timeline.name) onRename(timeline.id, trimmed);
    else setRenameValue(timeline.name);
    setIsRenaming(false);
  };

  // We need the actual task data to draw the mini Gantt chart.
  // The Dashboard only provides "metadata" (name, taskCount) via props, 
  // so we fetch the full task array directly from localStorage.
  const [actualTasks, setActualTasks] = useState(() => {
    if (timeline.taskCount === 0) return [];
    
    // We use safeGetItem to prevent errors during Server-Side Rendering (SSR)
    const raw = safeGetItem(`cascado_data_${timeline.id}`);
    if (raw) {
      try { return JSON.parse(raw).tasks || []; } catch (e) { return []; }
    }
    return [];
  });

  // If the taskCount prop changes (e.g., user added a task in the editor and came back),
  // we re-fetch the data to keep the preview up to date.
  useEffect(() => {
    if (timeline.taskCount > 0) {
      const raw = safeGetItem(`cascado_data_${timeline.id}`);
      if (raw) {
        try { setActualTasks(JSON.parse(raw).tasks || []); } catch (e) { setActualTasks([]); }
      }
    } else {
      setActualTasks([]);
    }
  }, [timeline.id, timeline.taskCount]);

  // Concept 1: Windowed Gantt Chart (The "Magnifying Glass")
  // Instead of trying to squish a 3-year project into a 2-inch card, 
  // we draw a mathematically exact Gantt chart but strictly limit the view 
  // to the first 30 days of the project.
  const bars = useMemo(() => {
    if (actualTasks.length === 0) return [];

    // Limit to rendering 8 lines maximum so the card doesn't get completely flooded
    const tasks = actualTasks.slice(0, 8); 
    
    // Step 1: Find the absolute earliest start date across all tasks
    // This will be the "0%" left edge of our window.
    let minTime = Infinity;
    tasks.forEach(t => {
      const start = new Date(t.date).getTime();
      if (start < minTime) minTime = start;
    });

    // Step 2: Define our fixed window span in milliseconds (30 days)
    // 30 days * 24 hours * 60 minutes * 60 seconds * 1000 ms
    const windowSpan = 30 * 24 * 60 * 60 * 1000;

    // Step 3: Map each task to a CSS percentage layout
    return tasks.map((t, i) => {
      const start = new Date(t.date).getTime();
      const durationMs = t.duration * 24 * 60 * 60 * 1000;
      
      // Calculate how far from the very beginning this task starts, as a percentage of 30 days.
      // If it starts on day 15, left = 50%.
      const left = ((start - minTime) / windowSpan) * 100;
      
      // Calculate how wide the task is relative to 30 days.
      // If it's a 30-day task, width = 100%. If it's a 60-day task, width = 200%.
      // (The CSS `overflow: hidden` on the parent container will gracefully crop anything > 100%)
      let width = (durationMs / windowSpan) * 100;
      
      // Ensure very short tasks (e.g. 1 day) don't become invisible 1-pixel slivers
      width = Math.max(width, 3);

      return {
        width: `${width}%`,
        marginLeft: `${left}%`,
        background: TASK_COLORS[i % TASK_COLORS.length],
      };
    });
  }, [actualTasks]);

  return (
    <div
      className={styles.card}
      onClick={() => !menuOpen && !isRenaming && onClick(timeline.id)}
      role="button"
      tabIndex={0}
      aria-label={`Open timeline: ${timeline.name}`}
      onKeyDown={(e) => { if (e.key === 'Enter' && !menuOpen && !isRenaming) onClick(timeline.id); }}
    >
      <div className={styles.top}>
        {isRenaming ? (
          <input
            ref={inputRef}
            className={styles.nameInput}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={submitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitRename();
              if (e.key === 'Escape') { setRenameValue(timeline.name); setIsRenaming(false); }
            }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className={styles.name}>{timeline.name}</span>
        )}

        <div ref={menuRef} style={{ position: 'relative' }}>
          <button
            className={styles.menuBtn}
            onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen); }}
            aria-label="Timeline options"
          >
            ⋯
          </button>
          {menuOpen && (
            <div className={styles.contextMenu}>
              <button className={styles.menuItem} onClick={(e) => { e.stopPropagation(); setMenuOpen(false); setIsRenaming(true); }}>
                ✏️ Rename
              </button>
              <button className={styles.menuItem} onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDuplicate(timeline.id); }}>
                📄 Duplicate
              </button>
              <button className={`${styles.menuItem} ${styles.danger}`} onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(timeline.id); }}>
                🗑️ Delete
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={styles.preview}>
        {bars.map((bar, i) => (
          <div key={i} className={styles.bar} style={bar} />
        ))}
      </div>

      <div className={styles.meta}>
        <span>
          <span className={`${styles.dot} ${timeline.theme === 'sleek' ? styles.dotSleek : styles.dotPoppy}`} />
          {timeAgo(timeline.lastEdited)}
        </span>
        <span>{timeline.taskCount} {timeline.taskCount === 1 ? 'task' : 'tasks'}</span>
      </div>
    </div>
  );
}
