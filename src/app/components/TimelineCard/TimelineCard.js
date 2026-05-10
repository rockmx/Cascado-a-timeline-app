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

  // Pre-defined visually appealing bar layouts for the abstract preview
  const ABSTRACT_BARS = useMemo(() => [
    { w: 40, x: 0 },
    { w: 65, x: 10 },
    { w: 35, x: 45 },
    { w: 55, x: 20 },
    { w: 80, x: 5 },
    { w: 45, x: 35 },
    { w: 50, x: 50 },
    { w: 70, x: 0 },
  ], []);

  // Generate an abstract, beautiful representation of timeline density
  const bars = useMemo(() => {
    if (timeline.taskCount === 0) return [];
    
    // Seed from ID so the pattern is stable for a given timeline
    const seed = timeline.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    
    // Show up to 6 lines to represent density without overcrowding
    const barCount = Math.min(timeline.taskCount, 6); 
    
    return Array.from({ length: barCount }, (_, i) => {
      // Pick a layout deterministically but staggered based on seed and index
      const layoutIdx = (seed + i * 7) % ABSTRACT_BARS.length;
      const layout = ABSTRACT_BARS[layoutIdx];
      
      return {
        width: `${layout.w}%`,
        marginLeft: `${layout.x}%`,
        background: TASK_COLORS[i % TASK_COLORS.length],
      };
    });
  }, [timeline.id, timeline.taskCount, ABSTRACT_BARS]);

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
