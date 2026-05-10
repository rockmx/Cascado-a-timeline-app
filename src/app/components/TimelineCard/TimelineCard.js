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

  const [actualTasks, setActualTasks] = useState(() => {
    if (typeof window === 'undefined' || timeline.taskCount === 0) return [];
    try {
      const raw = localStorage.getItem(`cascado_data_${timeline.id}`);
      if (raw) return JSON.parse(raw).tasks || [];
    } catch (e) {}
    return [];
  });

  // Re-fetch if taskCount changes via props
  useEffect(() => {
    if (timeline.taskCount > 0) {
      try {
        const raw = localStorage.getItem(`cascado_data_${timeline.id}`);
        if (raw) setActualTasks(JSON.parse(raw).tasks || []);
      } catch (e) {}
    } else {
      setActualTasks([]);
    }
  }, [timeline.id, timeline.taskCount]);

  // Generate an exact miniature Gantt chart
  const bars = useMemo(() => {
    if (actualTasks.length === 0) return [];

    const tasks = actualTasks.slice(0, 8); // Max 8 bars in preview
    
    let minTime = Infinity;
    let maxTime = -Infinity;
    
    tasks.forEach(t => {
      const start = new Date(t.date).getTime();
      const end = start + (t.duration * 24 * 60 * 60 * 1000);
      if (start < minTime) minTime = start;
      if (end > maxTime) maxTime = end;
    });

    const totalSpan = maxTime - minTime;

    return tasks.map((t, i) => {
      const start = new Date(t.date).getTime();
      let left = 0;
      let width = 100;
      
      if (totalSpan > 0) {
        left = ((start - minTime) / totalSpan) * 100;
        const durationMs = t.duration * 24 * 60 * 60 * 1000;
        width = (durationMs / totalSpan) * 100;
      }

      width = Math.max(width, 5); // min 5% width so tiny tasks are visible
      if (left + width > 100) left = 100 - width; // prevent overflow

      return {
        width: `${width}%`,
        marginLeft: `${left}%`,
        background: TASK_COLORS[i % TASK_COLORS.length]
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
