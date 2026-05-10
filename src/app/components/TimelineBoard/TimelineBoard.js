'use client';

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { today, addDays, getTaskColor, generateId } from '../../lib/utils';
import styles from './TimelineBoard.module.css';

// ─── Constants ───────────────────────────────────────────────────────

/** Width of each day column in pixels */
const DAY_WIDTH = 40;

/** How many padding days to show before the first task and after the last */
const PAD_DAYS = 3;

// ─── Helper Functions ────────────────────────────────────────────────

/**
 * Calculate the number of days between two date strings.
 * A positive result means dateB is after dateA.
 */
function daysBetween(dateA, dateB) {
  const a = new Date(dateA);
  const b = new Date(dateB);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Format a date string as "Mon 5" or "Tue 12" for the column headers.
 */
function formatColumnDate(dateStr) {
  const d = new Date(dateStr);
  const day = d.toLocaleDateString('en-US', { weekday: 'short' });
  return `${day} ${d.getDate()}`;
}

/**
 * Calculate the visible date range for the grid.
 * Shows from (earliest task start - PAD) to (latest task end + PAD),
 * with a minimum of 14 days so the board never looks too empty.
 */
function getDateRange(tasks) {
  const todayStr = today();

  if (tasks.length === 0) {
    // No tasks: show 14 days starting from today
    return { startDate: addDays(todayStr, -2), totalDays: 14 };
  }

  // Find the earliest start date and the latest end date across all tasks.
  // String comparison works for YYYY-MM-DD because lexicographic order
  // matches chronological order (e.g., "2026-01-15" < "2026-02-01").
  let earliest = tasks[0].startDate;
  let latestEnd = addDays(tasks[0].startDate, tasks[0].duration);

  for (const task of tasks) {
    if (task.startDate < earliest) earliest = task.startDate;
    const taskEnd = addDays(task.startDate, task.duration);
    if (taskEnd > latestEnd) latestEnd = taskEnd;
  }

  // Add padding so tasks don't start/end at the very edge of the grid
  const startDate = addDays(earliest, -PAD_DAYS);
  const endDate = addDays(latestEnd, PAD_DAYS);
  const totalDays = Math.max(daysBetween(startDate, endDate), 14);

  return { startDate, totalDays };
}

// ─── TaskBar Component ───────────────────────────────────────────────

/**
 * A single draggable, resizable task bar on the timeline.
 *
 * Handles:
 * - US-06: Drag left/right to reschedule
 * - US-07: Drag right edge to resize (change duration)
 * - US-08: Double-click to inline edit the name
 * - US-09: Click ✕ to delete
 *
 * @param {Object} props
 * @param {Object} props.task - The task data (id, name, startDate, duration, color)
 * @param {string} props.gridStart - The start date of the visible grid
 * @param {Function} props.onUpdate - Called with (taskId, changes) to update the task
 * @param {Function} props.onDelete - Called with (taskId) to delete the task
 */
function TaskBar({ task, gridStart, onUpdate, onDelete }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(task.name);
  const [isDragging, setIsDragging] = useState(false);
  const [isExiting, setIsExiting] = useState(false); // For exit animation (US-09)
  const inputRef = useRef(null);
  const barRef = useRef(null);

  // Keep editValue in sync if the task name changes from outside
  // (e.g., undo/redo or another component renames it).
  useEffect(() => { setEditValue(task.name); }, [task.name]);

  // Position and width calculated from dates:
  // - leftPx: how far from the grid's left edge this bar starts
  // - widthPx: how wide the bar is (1 day minimum so it's always visible)
  const leftPx = daysBetween(gridStart, task.startDate) * DAY_WIDTH;
  const widthPx = Math.max(task.duration * DAY_WIDTH, DAY_WIDTH);

  // Focus the input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // ── Submit the rename ──
  const submitRename = () => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== task.name) {
      onUpdate(task.id, { name: trimmed });
    } else {
      setEditValue(task.name);
    }
    setIsEditing(false);
  };

  // ── Delete with exit animation (US-09) ──
  // Plays a fade-out animation, then calls onDelete after it finishes.
  const handleDelete = () => {
    setIsExiting(true);
    // Wait for the CSS animation to finish (200ms) before actually removing
    setTimeout(() => onDelete(task.id), 200);
  };

  // ── Keyboard support (US-09): Delete/Backspace key deletes the task ──
  const handleKeyDown = (e) => {
    if (isEditing) return; // Don't intercept keys while editing the name
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      handleDelete();
    }
    // Enter key starts editing the name
    if (e.key === 'Enter') {
      e.preventDefault();
      setIsEditing(true);
    }
  };

  // ── Drag to reschedule (US-06) ──
  // How it works:
  // 1. On mousedown, we record the starting X position and the task's original date.
  // 2. On mousemove, we calculate how many days the mouse has moved.
  // 3. We only call onUpdate when the day count actually changes (not every pixel),
  //    which prevents hundreds of unnecessary state updates during a single drag.
  // 4. On mouseup, we clean up the listeners.
  const handleDragStart = (e) => {
    if (isEditing) return; // Don't drag while editing the name
    e.preventDefault();

    const startX = e.clientX;
    const originalDate = task.startDate;
    let lastDeltaDays = 0; // Track the last delta to avoid redundant updates
    setIsDragging(true);

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaDays = Math.round(deltaX / DAY_WIDTH);
      // Only update if the rounded day count changed from last time
      if (deltaDays !== lastDeltaDays) {
        lastDeltaDays = deltaDays;
        const newDate = addDays(originalDate, deltaDays);
        onUpdate(task.id, { startDate: newDate });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // ── Resize to change duration (US-07) ──
  // Same pattern as drag, but changes duration instead of start date.
  const handleResizeStart = (e) => {
    e.preventDefault();
    e.stopPropagation(); // Don't trigger the drag handler

    const startX = e.clientX;
    const originalDuration = task.duration;
    let lastDeltaDays = 0; // Track to avoid redundant updates

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaDays = Math.round(deltaX / DAY_WIDTH);
      if (deltaDays !== lastDeltaDays) {
        lastDeltaDays = deltaDays;
        const newDuration = Math.max(originalDuration + deltaDays, 1); // minimum 1 day
        onUpdate(task.id, { duration: newDuration });
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <div
      ref={barRef}
      className={`${styles.taskBar} ${isDragging ? styles.taskBarDragging : ''} ${isExiting ? styles.taskBarExiting : ''}`}
      style={{
        left: `${leftPx}px`,
        width: `${widthPx}px`,
        background: task.color,
      }}
      onMouseDown={handleDragStart}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label={`Task: ${task.name}, ${task.duration} day${task.duration === 1 ? '' : 's'}. Click name to edit, press Delete to remove.`}
      title={`${task.name} — ${task.duration} day${task.duration === 1 ? '' : 's'}`}
    >
      {/* Task name or edit input (US-08) */}
      {/* Single-click on the name text starts editing (per PRD) */}
      {isEditing ? (
        <input
          ref={inputRef}
          className={styles.taskNameInput}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={submitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitRename();
            if (e.key === 'Escape') { setEditValue(task.name); setIsEditing(false); }
          }}
          onMouseDown={(e) => e.stopPropagation()} // Don't trigger drag
        />
      ) : (
        <span
          className={styles.taskName}
          onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
          onMouseDown={(e) => e.stopPropagation()} // Don't trigger drag when clicking name
        >
          {task.name}
        </span>
      )}

      {/* Delete button (US-09) — visible on hover, uses exit animation */}
      <button
        className={styles.deleteBtn}
        onClick={(e) => { e.stopPropagation(); handleDelete(); }}
        onMouseDown={(e) => e.stopPropagation()}
        aria-label={`Delete task: ${task.name}`}
      >
        ✕
      </button>

      {/* Resize handle on the right edge (US-07) */}
      <div
        className={styles.resizeHandle}
        onMouseDown={handleResizeStart}
      />
    </div>
  );
}

// ─── Main TimelineBoard Component ────────────────────────────────────

/**
 * The Gantt-style timeline board.
 * Displays a horizontal date grid with task bars that can be
 * dragged, resized, renamed, and deleted.
 *
 * @param {Object} props
 * @param {Object} props.data - The timeline data ({ tasks: [...] })
 * @param {Function} props.onDataChange - Called with the updated data object
 */
export default function TimelineBoard({ data, onDataChange }) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskDate, setNewTaskDate] = useState(today());
  const [newTaskDuration, setNewTaskDuration] = useState(3);
  const nameInputRef = useRef(null);

  // Calculate the visible date range based on the tasks
  const { startDate: gridStart, totalDays } = useMemo(
    () => getDateRange(data.tasks),
    [data.tasks]
  );

  // Generate an array of date strings for the column headers
  const columns = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => addDays(gridStart, i)),
    [gridStart, totalDays]
  );

  const todayStr = today();

  // Focus the name input when the add form opens
  useEffect(() => {
    if (showAddForm && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [showAddForm]);

  // ── Update a single task by its ID (US-06, US-07, US-08) ──
  // Uses a functional updater (prev => ...) so this callback doesn't depend
  // on `data`. This means it's created once and never recreated, which
  // prevents unnecessary re-renders of all TaskBar children.
  const handleUpdateTask = useCallback((taskId, changes) => {
    onDataChange(prev => ({
      ...prev,
      tasks: prev.tasks.map(t =>
        t.id === taskId ? { ...t, ...changes } : t
      ),
    }));
  }, [onDataChange]);

  // ── Delete a task by its ID (US-09) ──
  const handleDeleteTask = useCallback((taskId) => {
    onDataChange(prev => ({
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== taskId),
    }));
  }, [onDataChange]);

  // ── Add a new task (US-05) ──
  const handleAddTask = (e) => {
    e.preventDefault();
    const trimmedName = newTaskName.trim();
    if (!trimmedName) return; // Don't allow empty names

    const newTask = {
      id: generateId(),
      name: trimmedName,
      startDate: newTaskDate,
      duration: Math.max(parseInt(newTaskDuration) || 1, 1), // minimum 1 day
      color: getTaskColor(data.tasks.length), // auto-pick next color
      dependsOn: null,
    };

    onDataChange({
      ...data,
      tasks: [...data.tasks, newTask],
    });

    // Reset the form for the next task
    setNewTaskName('');
    setNewTaskDate(today());
    setNewTaskDuration(3);
    setShowAddForm(false);
  };

  // ── Empty state ──
  if (data.tasks.length === 0 && !showAddForm) {
    return (
      <div className={styles.board}>
        <div className={styles.emptyBoard}>
          <span className={styles.emptyIcon}>🎯</span>
          <span className={styles.emptyText}>No tasks yet</span>
          <span className={styles.emptyHint}>Add your first task to get started</span>
        </div>
        <div className={styles.addRow}>
          <button className={styles.addBtn} onClick={() => setShowAddForm(true)}>
            + Add Task
          </button>
        </div>
      </div>
    );
  }

  const gridWidth = totalDays * DAY_WIDTH;

  return (
    <div className={styles.board}>
      {/* ── Date header row ── */}
      <div className={styles.dateHeader} style={{ width: `${gridWidth}px` }}>
        {columns.map((dateStr) => (
          <div
            key={dateStr}
            className={`${styles.dateCell} ${dateStr === todayStr ? styles.dateCellToday : ''}`}
            style={{ width: `${DAY_WIDTH}px` }}
          >
            {formatColumnDate(dateStr)}
          </div>
        ))}
      </div>

      {/* ── Task lanes ── */}
      <div className={styles.lanes} style={{ width: `${gridWidth}px` }}>
        {/* Vertical grid lines */}
        <div className={styles.gridLines}>
          {columns.map((dateStr) => (
            <div
              key={dateStr}
              className={`${styles.gridLine} ${dateStr === todayStr ? styles.gridLineToday : ''}`}
              style={{ width: `${DAY_WIDTH}px` }}
            />
          ))}
        </div>

        {/* One row per task */}
        {data.tasks.map((task) => (
          <div key={task.id} className={styles.taskRow}>
            <TaskBar
              task={task}
              gridStart={gridStart}
              onUpdate={handleUpdateTask}
              onDelete={handleDeleteTask}
            />
          </div>
        ))}
      </div>

      {/* ── Add task row (US-05) ── */}
      <div className={styles.addRow}>
        {showAddForm ? (
          <form className={styles.addForm} onSubmit={handleAddTask}>
            <input
              ref={nameInputRef}
              className={`${styles.addInput} ${styles.addInputName}`}
              type="text"
              placeholder="Task name"
              aria-label="Task name"
              value={newTaskName}
              onChange={(e) => setNewTaskName(e.target.value)}
              required
            />
            <div className={styles.inputGroup}>
              <span className={styles.inputLabel}>Start Date:</span>
              <input
                className={`${styles.addInput} ${styles.addInputDate}`}
                type="date"
                aria-label="Start date"
                value={newTaskDate}
                onChange={(e) => setNewTaskDate(e.target.value)}
                required
              />
            </div>
            <div className={styles.inputGroup}>
              <span className={styles.inputLabel}>Duration:</span>
              <input
                className={`${styles.addInput} ${styles.addInputDuration}`}
                type="number"
                min="1"
                max="365"
                placeholder="Days"
                aria-label="Duration in days"
                value={newTaskDuration}
                onChange={(e) => setNewTaskDuration(e.target.value)}
                required
              />
              <span className={styles.inputLabelSuffix}>days</span>
            </div>
            <button className={styles.addSubmit} type="submit">Add</button>
            <button className={styles.addCancel} type="button" onClick={() => setShowAddForm(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <button className={styles.addBtn} onClick={() => setShowAddForm(true)}>
            + Add Task
          </button>
        )}
      </div>
    </div>
  );
}
