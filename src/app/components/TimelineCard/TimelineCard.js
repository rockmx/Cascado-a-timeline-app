'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { timeAgo, TASK_COLORS } from '../../lib/utils';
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

  // Generate mini preview bars that look like a tiny Gantt chart.
  // We use the timeline ID as a seed so each card looks unique but stays
  // consistent across re-renders (no random flicker).
  // useMemo prevents recalculation unless the ID or task count changes.
  const bars = useMemo(() => {
    if (timeline.taskCount === 0) return [];
    const seed = timeline.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const barCount = Math.min(Math.max(timeline.taskCount, 3), 5); // Show 3–5 bars
    return Array.from({ length: barCount }, (_, i) => ({
      width: `${30 + ((seed * (i + 1) * 7) % 50)}%`,
      marginLeft: `${((seed * (i + 1) * 3) % 30)}%`,
      background: TASK_COLORS[i % TASK_COLORS.length],
    }));
  }, [timeline.id, timeline.taskCount]);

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
