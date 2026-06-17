'use client';

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { today, addDays, getTaskColor, generateId, daysBetween, isWeekend, addWorkingDays, workingDaysBetween, parseUTCDate } from '../../lib/utils';
import DependencyOverlay from './DependencyOverlay';
import BulkTaskImport from './BulkTaskImport';
import styles from './TimelineBoard.module.css';

// ─── Constants ───────────────────────────────────────────────────────
// (DAY_WIDTH is now passed as a prop for zooming support)

/** How many padding days to show before the first task and after the last */
const PAD_DAYS = 3;

// ─── Helper Functions ────────────────────────────────────────────────

// Removed local daysBetween to use the one from utils

/**
 * Format a date string based on zoom preset and custom display formats for daily columns.
 */
function formatColumnDate(dateStr, dayWidth, format = 'short') {
  const d = parseUTCDate(dateStr);
  if (dayWidth < 8) {
    // Months view: Show "Oct '26"
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  }
  if (dayWidth < 30) {
    // Weeks view: Show "Oct 12"
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }
  
  // Days view: Respect custom dateDisplayFormat setting
  if (format === 'medium') {
    // Show "May 5"
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }
  if (format === 'numeric') {
    // Show "05/05"
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${mm}/${dd}`;
  }
  
  // Default 'short': Show "Mon 5"
  const day = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  return `${day} ${d.getUTCDate()}`;
}

/**
 * Calculate the visible date range for the grid.
 * We want the grid to show all tasks, but also provide a little "padding"
 * before the first task and after the last task so it doesn't look cramped.
 * 
 * @param {Array} tasks - List of task objects
 * @returns {Object} { startDate: DateString, totalDays: Number }
 */
function getDateRange(tasks, currentView, workingDaysMode = false) {
  const todayStr = today();
  const addDaysFn = workingDaysMode ? addWorkingDays : addDays;

  // Edge case: If there are no tasks, just show a blank 14-day grid starting recently.
  if (tasks.length === 0) {
    return { startDate: addDays(todayStr, -2), totalDays: 14 };
  }

  // To find the boundaries, we use JavaScript's ability to natively sort 
  // YYYY-MM-DD string formats chronologically.
  // E.g., "2026-01-05" is naturally "less than" "2026-02-10".
  
  // Create an array of just the start dates, sort it, and pick the first one (earliest)
  const startDates = tasks.map(t => t.startDate).sort();
  const earliest = startDates[0];

  // Calculate the absolute end date for every task (start + duration), sort, pick the last (latest)
  const endDates = tasks.map(t => addDaysFn(t.startDate, t.duration)).sort();
  const latestEnd = endDates[endDates.length - 1];

  let padDays = 3;
  let minDays = 14;

  if (currentView === 'weeks') {
    padDays = 10;
    minDays = 70;
  } else if (currentView === 'months') {
    padDays = 30;
    minDays = 240;
  }

  // Add padding days so tasks don't start/end exactly flush with the grid boundaries
  const startDate = addDays(earliest, -padDays);
  const endDate = addDays(latestEnd, padDays);
  
  // Calculate total days between start and end. 
  // We enforce a minimum of 14 days so the board never looks tiny.
  const totalDays = Math.max(daysBetween(startDate, endDate), minDays);

  return { startDate, totalDays };
}

function getCriticalPath(tasks, workingDaysMode = false) {
  if (tasks.length === 0) return new Set();

  const addDaysFn = workingDaysMode ? addWorkingDays : addDays;
  const daysBetweenFn = workingDaysMode ? workingDaysBetween : daysBetween;

  const taskMap = {};
  tasks.forEach(t => {
    taskMap[t.id] = {
      ...t,
      endDate: addDaysFn(t.startDate, t.duration),
      predecessors: Array.isArray(t.dependsOn) ? t.dependsOn : (t.dependsOn ? [t.dependsOn] : [])
    };
  });

  let maxEnd = '';
  tasks.forEach(t => {
    const end = taskMap[t.id].endDate;
    if (!maxEnd || daysBetweenFn(maxEnd, end) > 0) {
      maxEnd = end;
    }
  });

  if (!maxEnd) return new Set();

  const criticalSet = new Set();
  const queue = [];

  tasks.forEach(t => {
    const info = taskMap[t.id];
    if (info.endDate === maxEnd) {
      criticalSet.add(t.id);
      queue.push(t.id);
    }
  });

  while (queue.length > 0) {
    const currId = queue.shift();
    const currTask = taskMap[currId];
    if (!currTask) continue;

    currTask.predecessors.forEach(predId => {
      const pred = taskMap[predId];
      if (pred && !criticalSet.has(predId)) {
        const gap = daysBetweenFn(pred.endDate, currTask.startDate);
        // Allow up to 3 calendar days of weekend tolerance or 1 working day gap
        const maxGap = workingDaysMode ? 1 : 3;
        if (gap <= maxGap) {
          criticalSet.add(predId);
          queue.push(predId);
        }
      }
    });
  }

  return criticalSet;
}

function getDownstreamTasks(taskId, tasksArray, visited = new Set()) {
  let downstream = [];
  for (const task of tasksArray) {
    const isDependent = Array.isArray(task.dependsOn)
      ? task.dependsOn.includes(taskId)
      : task.dependsOn === taskId;

    if (isDependent && !visited.has(task.id)) {
      visited.add(task.id);
      downstream.push(task);
      downstream = downstream.concat(getDownstreamTasks(task.id, tasksArray, visited));
    }
  }
  return downstream;
}

/**
 * Helper to determine high-contrast text color based on background hex color.
 */
function getContrastColor(hexColor) {
  if (!hexColor) return '#ffffff';
  let hex = hexColor.replace('#', '');
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  if (hex.length !== 6) return '#ffffff';
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 140 ? '#1a1a1a' : '#ffffff';
}

// ─── TaskBar Component ───────────────────────────────────────────────

/**
 * A single draggable, resizable task bar on the timeline.
 *
 * Handles:
 * - US-06: Drag left/right to reschedule
 * - US-07: Drag right edge to resize (change duration)
 * - US-08: Click the name or press Enter to inline edit the name
 * - US-09: Click ✕ to delete
 *
 * @param {Object} props
 * @param {Object} props.task - The task data (id, name, startDate, duration, color)
 * @param {string} props.gridStart - The start date of the visible grid
 * @param {Function} props.onUpdate - Called with (taskId, changes) to update the task
 * @param {Function} props.onDelete - Called with (taskId) to delete the task
 * @param {number} props.dayWidth - The current zoom level in pixels per day
 */
function TaskBar({ task, gridStart, onUpdate, onDelete, onContextMenu, dayWidth,
  barShape = 'rounded', barHeight = 'normal', labelPosition = 'inside', showDurationLabel = false,
  onStartReorder, onEndReorder, isCritical, columns = [], workingDaysMode = false }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(task.name);
  const [isDragging, setIsDragging] = useState(false);
  const [isExiting, setIsExiting] = useState(false); // For exit animation (US-09)
  const [dragPreview, setDragPreview] = useState(null); // Local state during drag to prevent grid jumping
  const inputRef = useRef(null);

  const addDaysFn = workingDaysMode ? addWorkingDays : addDays;
  const daysBetweenFn = workingDaysMode ? workingDaysBetween : daysBetween;

  // Position and width calculated from dates using visible grid columns:
  const displayStart = dragPreview ? dragPreview.startDate : task.startDate;
  const displayDuration = task.isMilestone ? 0 : (dragPreview ? dragPreview.duration : task.duration);
  const displayEnd = addDaysFn(displayStart, displayDuration);

  // Helper to find column index (defaults to calendar days if columns not loaded)
  const getColIndex = (dateStr) => {
    if (!columns || columns.length === 0) {
      return daysBetweenFn(gridStart, dateStr);
    }
    const idx = columns.indexOf(dateStr);
    if (idx !== -1) return idx;
    
    // If date is not in columns (e.g. weekend hidden), find the closest visible column
    const nextIdx = columns.findIndex(d => d >= dateStr);
    if (nextIdx !== -1) return nextIdx;
    return columns.length;
  };

  const startIdx = getColIndex(displayStart);
  const endIdx = getColIndex(displayEnd);

  const leftPx = startIdx * dayWidth;
  // Milestones are rendered with a fixed width equivalent to dayWidth, visually a diamond
  const widthPx = task.isMilestone 
    ? dayWidth 
    : Math.max((endIdx - startIdx) * dayWidth, dayWidth);


  const startEditing = () => {
    setEditValue(task.name);
    setIsEditing(true);
  };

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
      startEditing();
    }
  };

  // ── Drag to reschedule (US-06) ──
  // This function allows a user to click and drag a task left or right to change its date.
  const handleDragStart = (e) => {
    if (isEditing) return; // Prevent dragging if the user is currently typing a new name
    e.preventDefault();    // Prevent text highlighting while dragging

    const startX = e.clientX;
    const originalDate = task.startDate;
    let lastDeltaDays = 0; 
    
    setIsDragging(true); // Triggers CSS classes (e.g., shadow, cursor change)

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaDays = Math.round(deltaX / dayWidth);
      
      if (deltaDays !== lastDeltaDays) {
        lastDeltaDays = deltaDays;
        
        // Calculate new date by shifting across columns
        const originalIndex = getColIndex(originalDate);
        const newIndex = Math.max(0, Math.min(columns.length - 1, originalIndex + deltaDays));
        const newDate = columns[newIndex] || addDaysFn(originalDate, deltaDays);
        
        setDragPreview({ startDate: newDate, duration: task.duration });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      
      if (lastDeltaDays !== 0) {
        const originalIndex = getColIndex(originalDate);
        const newIndex = Math.max(0, Math.min(columns.length - 1, originalIndex + lastDeltaDays));
        const newDate = columns[newIndex] || addDaysFn(originalDate, lastDeltaDays);
        onUpdate(task.id, { startDate: newDate });
      }
      setDragPreview(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // ── Resize to change duration (Right edge) (US-07) ──
  const handleResizeStart = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const originalDuration = task.duration;
    let lastDeltaDays = 0;

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaDays = Math.round(deltaX / dayWidth);
      
      if (deltaDays !== lastDeltaDays) {
        lastDeltaDays = deltaDays;
        
        const displayEnd = addDaysFn(task.startDate, originalDuration);
        const originalEndIndex = getColIndex(displayEnd);
        const newEndIndex = Math.max(0, Math.min(columns.length - 1, originalEndIndex + deltaDays));
        const newEndDate = columns[newEndIndex] || addDaysFn(displayEnd, deltaDays);
        const newDuration = Math.max(daysBetweenFn(task.startDate, newEndDate), 1);
        
        setDragPreview({ startDate: task.startDate, duration: newDuration });
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      
      if (lastDeltaDays !== 0) {
        const displayEnd = addDaysFn(task.startDate, originalDuration);
        const originalEndIndex = getColIndex(displayEnd);
        const newEndIndex = Math.max(0, Math.min(columns.length - 1, originalEndIndex + lastDeltaDays));
        const newEndDate = columns[newEndIndex] || addDaysFn(displayEnd, lastDeltaDays);
        const finalDuration = Math.max(daysBetweenFn(task.startDate, newEndDate), 1);
        
        onUpdate(task.id, { duration: finalDuration });
      }
      setDragPreview(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // ── Resize from Left Edge ──
  const handleLeftResizeStart = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const originalDuration = task.duration;
    const originalStartDate = task.startDate;
    let lastDeltaDays = 0;

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaDays = Math.round(deltaX / dayWidth);
      
      if (deltaDays !== lastDeltaDays) {
        lastDeltaDays = deltaDays;
        
        const originalEnd = addDaysFn(originalStartDate, originalDuration);
        const originalIndex = getColIndex(originalStartDate);
        
        const minDurationDate = addDaysFn(originalEnd, -1);
        const maxStartIndex = getColIndex(minDurationDate);
        
        const newIndex = Math.max(0, Math.min(maxStartIndex, originalIndex + deltaDays));
        const newStart = columns[newIndex] || addDaysFn(originalStartDate, deltaDays);
        const newDuration = Math.max(daysBetweenFn(newStart, originalEnd), 1);
        
        setDragPreview({ startDate: newStart, duration: newDuration });
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      
      if (lastDeltaDays !== 0) {
        const originalEnd = addDaysFn(originalStartDate, originalDuration);
        const originalIndex = getColIndex(originalStartDate);
        
        const minDurationDate = addDaysFn(originalEnd, -1);
        const maxStartIndex = getColIndex(minDurationDate);
        
        const newIndex = Math.max(0, Math.min(maxStartIndex, originalIndex + lastDeltaDays));
        const newStart = columns[newIndex] || addDaysFn(originalStartDate, lastDeltaDays);
        const finalDuration = Math.max(daysBetweenFn(newStart, originalEnd), 1);
        
        onUpdate(task.id, { 
          duration: finalDuration, 
          startDate: newStart 
        });
      }
      setDragPreview(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <div
      className={`
        ${styles.taskBar}
        ${task.isMilestone ? styles.milestoneTask : ''}
        ${!task.isMilestone ? (styles[`barShape_${barShape}`] || '') : ''}
        ${!task.isMilestone ? (styles[`barHeight_${barHeight}`] || '') : ''}
        ${labelPosition === 'above' ? styles.labelAbove : ''}
        ${isDragging ? styles.taskBarDragging : ''}
        ${isExiting ? styles.taskBarExiting : ''}
        ${isCritical ? styles.criticalTask : ''}
      `}
      style={{
        left: task.isMilestone ? `${leftPx + dayWidth / 2}px` : `${leftPx}px`,
        width: task.isMilestone ? '24px' : `${widthPx}px`,
        height: task.isMilestone ? '24px' : undefined,
        background: task.isMilestone ? task.color : 'transparent',
      }}
      onMouseDown={handleDragStart}
      onKeyDown={handleKeyDown}
      onContextMenu={onContextMenu}
      tabIndex={0}
      role="button"
      aria-label={`Task: ${task.name}, ${task.duration} day${task.duration === 1 ? '' : 's'}. Click name to edit, right-click for options.`}
      title={`${task.name} — ${task.duration} day${task.duration === 1 ? '' : 's'}`}
    >
      {/* Dynamic Background Segments for Exclude Weekends Mode */}
      {!task.isMilestone && (
        <div 
          className={styles.taskBarBackground} 
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            display: 'flex',
            zIndex: 0,
          }}
        >
          {Array.from({ length: endIdx - startIdx }).map((_, i) => {
            const dateStr = columns[startIdx + i];
            const isSegWeekend = dateStr ? isWeekend(dateStr) : false;
            const isGap = workingDaysMode && isSegWeekend;
            
            if (isGap) {
              return (
                <div 
                  key={i} 
                  style={{ 
                    width: `${dayWidth}px`, 
                    height: '100%', 
                    background: 'transparent' 
                  }} 
                />
              );
            }

            // Calculate active segment indexes for progress fill
            let activeIdx = 0;
            let activeCount = 0;
            for (let j = 0; j < endIdx - startIdx; j++) {
              const d = columns[startIdx + j];
              const isW = d ? isWeekend(d) : false;
              const isG = workingDaysMode && isW;
              if (!isG) {
                if (j === i) {
                  activeIdx = activeCount;
                }
                activeCount++;
              }
            }

            const progressThreshold = activeCount * ((task.progress || 0) / 100);
            let segmentProgress = 0;
            if (activeIdx < Math.floor(progressThreshold)) {
              segmentProgress = 100;
            } else if (activeIdx === Math.floor(progressThreshold)) {
              segmentProgress = (progressThreshold - activeIdx) * 100;
            }

            // Rounding logic for segments
            const isPrevGap = i === 0 || (workingDaysMode && isWeekend(columns[startIdx + i - 1]));
            const isNextGap = i === (endIdx - startIdx) - 1 || (workingDaysMode && isWeekend(columns[startIdx + i + 1]));
            
            let borderRadius = '0px';
            if (isPrevGap && isNextGap) {
              borderRadius = '6px';
            } else if (isPrevGap) {
              borderRadius = '6px 0 0 6px';
            } else if (isNextGap) {
              borderRadius = '0 6px 6px 0';
            }

            return (
              <div
                key={i}
                style={{
                  width: `${dayWidth}px`,
                  height: '100%',
                  background: task.color,
                  borderRadius: borderRadius,
                  position: 'relative',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {segmentProgress > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: `${segmentProgress}%`,
                      height: '100%',
                      background: 'rgba(0, 0, 0, 0.25)',
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Reorder Drag Handle */}
      <div 
        className={styles.reorderHandle}
        onMouseDown={onStartReorder}
        onMouseUp={onEndReorder}
        title="Drag vertically to reorder task or move to another swimlane"
        style={{ zIndex: 2 }}
      >
        ⋮⋮
      </div>

      {/* Progress Fill (Calendar days mode) */}
      {!workingDaysMode && !task.isMilestone && task.progress > 0 && (
        <div 
          className={styles.progressFill} 
          style={{ width: `${task.progress}%`, zIndex: 1 }} 
        />
      )}

      {/* Left Resize Handle */}
      {!task.isMilestone && (
        <div
          className={`${styles.resizeHandle} ${styles.resizeHandleLeft}`}
          onMouseDown={handleLeftResizeStart}
        />
      )}

      {/* Task name or edit input (US-08) */}
      {/* Single-click on the name text starts inline editing */}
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
          className={`${styles.taskName} ${labelPosition === 'above' && !task.isMilestone ? styles.taskNameAbove : ''}`}
          style={{
            color: labelPosition === 'inside' ? getContrastColor(task.color) : undefined
          }}
          onClick={(e) => { e.stopPropagation(); startEditing(); }}
          onMouseDown={(e) => e.stopPropagation()} // Don't trigger drag when clicking name
        >
          {task.name}
        </span>
      )}

      {/* Render Tags */}
      {Array.isArray(task.tags) && task.tags.length > 0 && (
        <div className={styles.taskTagsContainer} onMouseDown={e => e.stopPropagation()}>
          {task.tags.map(t => {
            const isDarkText = getContrastColor(task.color) === '#1a1a1a';
            return (
              <span 
                key={t} 
                className={styles.taskTag}
                style={isDarkText ? {
                  background: 'rgba(0, 0, 0, 0.08)',
                  borderColor: 'rgba(0, 0, 0, 0.12)',
                  color: '#1a1a1a',
                  textShadow: 'none'
                } : undefined}
              >
                {t}
              </span>
            );
          })}
        </div>
      )}

      {/* Render Subtasks Completion Badge */}
      {Array.isArray(task.subtasks) && task.subtasks.length > 0 && (
        <span 
          className={styles.taskSubtasksBadge} 
          style={getContrastColor(task.color) === '#1a1a1a' ? {
            background: 'rgba(0, 0, 0, 0.08)',
            color: 'rgba(0, 0, 0, 0.7)'
          } : undefined}
          onMouseDown={e => e.stopPropagation()}
        >
          ☑ {task.subtasks.filter(s => s.completed).length}/{task.subtasks.length}
        </span>
      )}

      {/* Hover Subtask Details Tooltip */}
      {Array.isArray(task.subtasks) && task.subtasks.length > 0 && (
        <div className={styles.subtasksTooltip} onMouseDown={e => e.stopPropagation()}>
          <div className={styles.tooltipHeader}>{task.name} Checklist</div>
          <div className={styles.tooltipBody}>
            {task.subtasks.map(sub => (
              <div key={sub.id} className={styles.tooltipItem}>
                <span className={sub.completed ? styles.tooltipCheckCompleted : styles.tooltipCheck}>
                  {sub.completed ? '✓' : '○'}
                </span>
                <span className={sub.completed ? styles.tooltipTextCompleted : styles.tooltipText}>
                  {sub.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Duration label on the bar (optional) */}
      {showDurationLabel && !isEditing && !task.isMilestone && (
        <span 
          className={styles.durationLabel}
          style={{
            color: getContrastColor(task.color)
          }}
        >
          {task.duration}d
        </span>
      )}

      {/* Right Resize Handle */}
      {!task.isMilestone && (
        <div
          className={`${styles.resizeHandle} ${styles.resizeHandleRight}`}
          onMouseDown={handleResizeStart}
        />
      )}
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
export default function TimelineBoard({ data, onDataChange, dayWidth = 40, settings = {} }) {
  // Merge with safe defaults so the component never crashes on missing keys
  const s = {
    showWeekends: true, showDependencyLines: true, showTodayMarker: true,
    columnBorderStyle: 'solid', barShape: 'rounded', barHeight: 'normal',
    labelPosition: 'inside', showDurationLabel: false, defaultDuration: 3,
    workingDaysMode: false, dateDisplayFormat: 'short',
    ...settings,
  };
  if (s.showWeekends === false) {
    s.workingDaysMode = true;
  }
  const [showAddForm, setShowAddForm] = useState(false);
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskDate, setNewTaskDate] = useState(today());
  const [newTaskDuration, setNewTaskDuration] = useState(s.defaultDuration);
  const [newTaskDependency, setNewTaskDependency] = useState('');
  const nameInputRef = useRef(null);

  // Edit Modal State
  const [editingTask, setEditingTask] = useState(null); // stores the task object currently being edited
  const [editFormState, setEditFormState] = useState(null);

  // Cascading Shift Modal State
  const [cascadePrompt, setCascadePrompt] = useState(null);

  // Context Menu State
  const [contextMenu, setContextMenu] = useState(null);

  // Row Drag-and-Drop Reordering State
  const [rowDraggableId, setRowDraggableId] = useState(null);
  const [draggedTaskId, setDraggedTaskId] = useState(null);

  // Close Context Menu when clicking anywhere else
  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    document.addEventListener('click', closeMenu);
    return () => document.removeEventListener('click', closeMenu);
  }, []);

  const currentView = useMemo(() => {
    if (dayWidth >= 30) return 'days';
    if (dayWidth >= 8) return 'weeks';
    return 'months';
  }, [dayWidth]);

  // Calculate the visible date range based on the tasks
  const { startDate: gridStart, totalDays } = useMemo(() => {
    if (s.customBoundsEnabled && s.customStart && s.customEnd) {
      const start = s.customStart;
      const end = s.customEnd;
      if (daysBetween(start, end) >= 0) {
        return { startDate: start, totalDays: daysBetween(start, end) + 1 };
      }
    }
    return getDateRange(data.tasks, currentView, s.workingDaysMode);
  }, [data.tasks, s.customBoundsEnabled, s.customStart, s.customEnd, currentView, s.workingDaysMode]);

  // Generate an array of date strings, filtering out weekends if showWeekends is off
  const columns = useMemo(() => {
    const all = Array.from({ length: totalDays }, (_, i) => addDays(gridStart, i));
    const hideWeekends = s.showWeekends === false;
    return hideWeekends ? all.filter(d => !isWeekend(d)) : all;
  }, [gridStart, totalDays, s.showWeekends]);

  // Compute Critical Path IDs
  const criticalPathIds = useMemo(() => {
    if (!s.highlightCriticalPath) return new Set();
    return getCriticalPath(data.tasks, s.workingDaysMode);
  }, [data.tasks, s.highlightCriticalPath, s.workingDaysMode]);

  // ── Smart Auto-stretching grid QOL update ──
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const effectiveDayWidth = useMemo(() => {
    if (containerWidth <= 0 || columns.length === 0) return dayWidth;
    if (s.autoStretchTimeline === false) return dayWidth;
    // Column widths should expand to fill container width if zoomed out
    return Math.max(dayWidth, containerWidth / columns.length);
  }, [dayWidth, containerWidth, columns.length, s.autoStretchTimeline]);

  const shouldShowBorder = useCallback((dateStr, index) => {
    if (currentView === 'days') return true;
    if (index === columns.length - 1) return true; // Always show right border for the very last column
    if (currentView === 'weeks') {
      const d = parseUTCDate(dateStr);
      const day = d.getUTCDay();
      const startsOn = s.weekStartsOn || 'monday';
      return startsOn === 'sunday' ? day === 6 : day === 0;
    }
    if (currentView === 'months') {
      const nextDayStr = addDays(dateStr, 1);
      return parseUTCDate(nextDayStr).getUTCDate() === 1;
    }
    return true;
  }, [currentView, columns.length, s.weekStartsOn]);

  // Group tasks by Swimlane and calculate precise Y positions for DependencyOverlay
  const { swimlaneGroups, swimlaneNames, taskYMap } = useMemo(() => {
    const map = {};
    data.tasks.forEach(t => {
      const g = t.swimlane || 'Default';
      if (!map[g]) map[g] = [];
      map[g].push(t);
    });
    
    const names = Object.keys(map).sort((a,b) => {
      if (a === 'Default') return -1;
      if (b === 'Default') return 1;
      return a.localeCompare(b);
    });

    const yMap = {};
    let currentY = 0;

    names.forEach(g => {
      const showHeader = names.length > 1 || names[0] !== 'Default';
      if (showHeader) currentY += 32; // height of .swimlaneHeader
      
      map[g].forEach(t => {
        let rowHeight = 48;
        let centerOffset = 24;
        
        if (s.labelPosition === 'above') {
          if (s.barHeight === 'comfortable') {
            rowHeight = 68;
            centerOffset = 39; // H (68) - P (8) - B/2 (21)
          } else if (s.barHeight === 'compact') {
            rowHeight = 56;
            centerOffset = 38; // H (56) - P (6) - B/2 (12)
          } else { // normal
            rowHeight = 56;
            centerOffset = 34; // H (56) - P (6) - B/2 (16)
          }
        }
        
        yMap[t.id] = currentY + centerOffset;
        currentY += rowHeight;
      });
    });

    return { swimlaneGroups: map, swimlaneNames: names, taskYMap: yMap };
  }, [data.tasks, s.labelPosition, s.barHeight]);

  const todayStr = today();

  // Focus the name input when the add form opens
  useEffect(() => {
    if (showAddForm && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [showAddForm]);

  // ── Update a single task by its ID (US-06, US-07, US-08) ──
  // We use `useCallback` so this function reference stays the same between renders.
  // This prevents all the <TaskBar /> components from unnecessarily re-rendering 
  // when unrelated state changes.
  const handleUpdateTask = useCallback((taskId, changes) => {
    
    // ── PHASE 4: Cascade Conflict Detection ──
    let hasConflict = false;
    let conflictDeltaDays = 0;
    
    // We only care about checking for cascades if the user dragged (changed startDate) 
    // or resized (changed duration) the task. Renaming doesn't affect dependencies.
    if (changes.startDate || changes.duration || changes.dependsOn !== undefined) {
      const task = data.tasks.find(t => t.id === taskId);
      if (task) {
        const addDaysFn = s.workingDaysMode ? addWorkingDays : addDays;
        const daysBetweenFn = s.workingDaysMode ? workingDaysBetween : daysBetween;

        // ── 1. Check Backward Conflict: Did we drag THIS task past its PREDECESSORS? ──
        const newDependsOn = changes.dependsOn !== undefined ? changes.dependsOn : task.dependsOn;
        const dependsOnArr = Array.isArray(newDependsOn) ? newDependsOn : (newDependsOn ? [newDependsOn] : []);
        
        if (dependsOnArr.length > 0) {
          let maxPredEndDate = '';
          for (const depId of dependsOnArr) {
            const predecessor = data.tasks.find(t => t.id === depId);
            if (predecessor) {
              const predEndDate = addDaysFn(predecessor.startDate, predecessor.duration);
              if (!maxPredEndDate || daysBetweenFn(maxPredEndDate, predEndDate) > 0) {
                maxPredEndDate = predEndDate;
              }
            }
          }
          
          if (maxPredEndDate) {
            const thisNewStart = changes.startDate || task.startDate;
            if (daysBetweenFn(thisNewStart, maxPredEndDate) > 0) {
              changes.startDate = maxPredEndDate;
            }
          }
        }

        // Calculate what the "new" end date of this task will be if we apply the changes
        const newStart = changes.startDate || task.startDate;
        const newDuration = changes.duration || task.duration;
        const newEndDateStr = addDaysFn(newStart, newDuration);
        
        // ── 2. Check Forward Conflict: Did we drag THIS task into its DEPENDENTS? ──
        // Find all tasks that DIRECTLY depend on this one.
        const directDependents = data.tasks.filter(t => {
          return Array.isArray(t.dependsOn) ? t.dependsOn.includes(taskId) : t.dependsOn === taskId;
        });
        
        // For each dependent, check if our new end date is pushing into their start date.
        // Finish-to-Start means Task B must start on or after Task A ends.
        for (const dep of directDependents) {
          const overlapDays = daysBetweenFn(dep.startDate, newEndDateStr);
          
          // If overlapDays > 0, it means the predecessor ends AFTER the dependent starts.
          // This is a chronological conflict!
          if (overlapDays > 0) {
            hasConflict = true;
            // We need to know exactly how many days to push the dependent tasks forward to fix it.
            // We take the Math.max in case there are multiple dependents with different overlaps,
            // ensuring we push the whole chain far enough to clear the worst conflict.
            if (overlapDays > conflictDeltaDays) conflictDeltaDays = overlapDays;
          }
        }
      }
    }

    // If we found a conflict, STOP the normal save process and show the Warning Modal instead.
    if (hasConflict && conflictDeltaDays > 0) {
      // Find ALL downstream tasks so we can tell the user exactly how many tasks will be affected
      const allDownstream = getDownstreamTasks(taskId, data.tasks);
      
      // Save the pending changes into state so the Modal knows what to execute if the user says "Yes"
      setCascadePrompt({
        taskId,
        changes,
        affectedCount: allDownstream.length,
        deltaDays: conflictDeltaDays
      });
      return; // Early return: Don't apply the update yet!
    }

    // No conflict? Proceed with normal update via Functional State Update
    onDataChange(prev => ({
      ...prev,
      tasks: prev.tasks.map(t =>
        // If it's the target task, merge the new changes. Otherwise, leave it alone.
        t.id === taskId ? { ...t, ...changes } : t
      ),
    }));
  }, [data.tasks, onDataChange, s.workingDaysMode]);

  // ── Handle Cascade Confirmation (US-12) ──
  // This runs if the user clicks "Yes, Auto-Shift" in the warning modal.
  const confirmCascade = () => {
    if (!cascadePrompt) return;
    
    const { taskId, changes, deltaDays } = cascadePrompt;
    
    // 1. Get the IDs of EVERY task down the chain that needs to be shifted.
    // We convert it to a Set for ultra-fast O(1) lookups during the map loop below.
    const tasksToUpdate = new Set(getDownstreamTasks(taskId, data.tasks).map(t => t.id));

    const addDaysFn = s.workingDaysMode ? addWorkingDays : addDays;

    // 2. Perform one massive state update that shifts the whole tree at once.
    // This allows the Undo system (when built) to revert the entire cascade in a single Ctrl+Z.
    onDataChange(prev => {
      return {
        ...prev,
        tasks: prev.tasks.map(t => {
          // A. Update the primary task that the user was originally dragging/resizing
          if (t.id === taskId) {
            return { ...t, ...changes };
          }
          // B. Shift all dependent tasks forward by the exact overlap delta
          if (tasksToUpdate.has(t.id)) {
            return { ...t, startDate: addDaysFn(t.startDate, deltaDays) };
          }
          // C. Leave everything else alone
          return t;
        })
      };
    });
    
    // Close the modal
    setCascadePrompt(null);
  };

  const cancelCascade = () => {
    setCascadePrompt(null);
  };

  // ── Delete a task by its ID (US-09) ──
  const handleDeleteTask = useCallback((taskId) => {
    onDataChange(prev => ({
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== taskId),
    }));
  }, [onDataChange]);

  // ── Handle Edit Modal Submission ──
  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editingTask || !editFormState) return;

    const trimmedName = editFormState.name.trim();
    if (!trimmedName) return;

    // Phase 4 Feedback: Prevent duplicate names (unless it's the SAME task's original name)
    if (trimmedName.toLowerCase() !== editingTask.name.toLowerCase() && 
        data.tasks.some(t => t.name.toLowerCase() === trimmedName.toLowerCase())) {
      alert('A task with this name already exists.');
      return;
    }

    // Pass all changes into handleUpdateTask
    // This perfectly hooks into our existing cascade auto-correction logic!
    handleUpdateTask(editingTask.id, {
      name: trimmedName,
      startDate: editFormState.startDate,
      duration: editFormState.isMilestone ? 0 : Math.max(parseInt(editFormState.duration) || 1, 1),
      color: editFormState.color,
      dependsOn: editFormState.dependsOn || null,
      progress: parseInt(editFormState.progress) || 0,
      isMilestone: !!editFormState.isMilestone,
      swimlane: editFormState.swimlane?.trim() || 'Default',
      tags: editFormState.tagsString ? editFormState.tagsString.split(',').map(t => t.trim()).filter(Boolean) : [],
      subtasks: editFormState.subtasks || [],
    });

    setEditingTask(null);
    setEditFormState(null);
  };

  // ── Add a new task (US-05) ──
  const handleAddTask = (e) => {
    e.preventDefault();
    const trimmedName = newTaskName.trim();
    if (!trimmedName) return; // Don't allow empty names

    // Phase 4 Feedback: Prevent duplicate names
    if (data.tasks.some(t => t.name.toLowerCase() === trimmedName.toLowerCase())) {
      alert('A task with this name already exists.');
      return;
    }

    let finalStartDate = newTaskDate;
    const depArr = Array.isArray(newTaskDependency) ? newTaskDependency : (newTaskDependency ? [newTaskDependency] : []);
    
    if (depArr.length > 0) {
      const addDaysFn = s.workingDaysMode ? addWorkingDays : addDays;
      const daysBetweenFn = s.workingDaysMode ? workingDaysBetween : daysBetween;
      let maxPredEndDate = '';
      for (const depId of depArr) {
        const predecessor = data.tasks.find(t => t.id === depId);
        if (predecessor) {
          const predEndDate = addDaysFn(predecessor.startDate, predecessor.duration);
          if (!maxPredEndDate || daysBetweenFn(maxPredEndDate, predEndDate) > 0) {
            maxPredEndDate = predEndDate;
          }
        }
      }
      if (maxPredEndDate && daysBetweenFn(finalStartDate, maxPredEndDate) > 0) {
        finalStartDate = maxPredEndDate;
      }
    }

    const newTask = {
      id: generateId(),
      name: trimmedName,
      startDate: finalStartDate,
      duration: Math.max(parseInt(newTaskDuration) || 1, 1), // minimum 1 day
      color: getTaskColor(data.tasks.length), // auto-pick next color
      dependsOn: depArr.length > 0 ? depArr : null,
    };

    onDataChange({
      ...data,
      tasks: [...data.tasks, newTask],
    });

    // Reset the form for the next task
    setNewTaskName('');
    setNewTaskDate(today());
    setNewTaskDuration(3);
    setNewTaskDependency('');
    setShowAddForm(false);
  };

  const handleBulkAddTasks = (tasksToAdd) => {
    onDataChange(prev => ({
      ...prev,
      tasks: [...prev.tasks, ...tasksToAdd],
    }));
  };

  const bulkTaskModal = showBulkAdd && (
    <BulkTaskImport
      tasks={data.tasks}
      onAddTasks={handleBulkAddTasks}
      onClose={() => setShowBulkAdd(false)}
    />
  );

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
          <button className={styles.addBtn} onClick={() => setShowBulkAdd(true)}>
            Paste Tasks
          </button>
        </div>
        {bulkTaskModal}
      </div>
    );
  }

  const gridWidth = columns.length * effectiveDayWidth;

  return (
    <>
      <div ref={containerRef} className={styles.board}>
      {/* ── Date header row ── */}
      <div className={styles.dateHeader} style={{ width: `${gridWidth}px` }}>
        {columns.map((dateStr, index) => {
          const hasBorder = shouldShowBorder(dateStr, index);
          return (
            <div
              key={dateStr}
              className={`
                ${styles.dateCell}
                ${s.showTodayMarker && dateStr === todayStr ? styles.dateCellToday : ''}
                ${isWeekend(dateStr) ? styles.dateCellWeekend : ''}
              `}
              style={{ 
                width: `${effectiveDayWidth}px`,
                borderRight: hasBorder ? undefined : 'none'
              }}
            >
              {/* 
                Intelligent Labeling based on zoom:
                - Full: Show every day
                - Weeks: Show only Monday or first day
                - Months: Show only 1st of month
              */}
              {(currentView === 'days' || 
                (currentView === 'weeks' && parseUTCDate(dateStr).getUTCDay() === ((s.weekStartsOn || 'monday') === 'sunday' ? 0 : 1)) || 
                (parseUTCDate(dateStr).getUTCDate() === 1)) && 
                formatColumnDate(dateStr, dayWidth, s.dateDisplayFormat)}
            </div>
          );
        })}
      </div>

      {/* ── Task lanes ── */}
      <div 
        className={`${styles.lanes} ${s.canvasBackground !== 'none' ? styles[`bg_${s.canvasBackground}`] : ''}`} 
        style={{ width: `${gridWidth}px` }}
      >
        {/* Vertical grid lines */}
        <div className={styles.gridLines}>
          {columns.map((dateStr, index) => {
            const hasBorder = shouldShowBorder(dateStr, index);
            return (
              <div
                key={dateStr}
                className={`
                  ${styles.gridLine}
                  ${s.showTodayMarker && dateStr === todayStr ? styles.gridLineToday : ''}
                  ${isWeekend(dateStr) ? styles.gridLineWeekend : ''}
                  ${s.columnBorderStyle === 'dashed' ? styles.gridLineDashed : ''}
                  ${s.columnBorderStyle === 'none' ? styles.gridLineNone : ''}
                `}
                style={{ 
                  width: `${effectiveDayWidth}px`,
                  borderRight: hasBorder ? undefined : 'none'
                }}
              />
            );
          })}
        </div>

        {/* Dependency overlay — hidden if user toggles it off */}
        {s.showDependencyLines && (
          <DependencyOverlay 
            tasks={data.tasks} 
            gridStart={gridStart} 
            dayWidth={effectiveDayWidth} 
            taskYMap={taskYMap}
            dependencyStyle={s.dependencyStyle}
            criticalPathIds={criticalPathIds}
            columns={columns}
            workingDaysMode={s.workingDaysMode}
          />
        )}

        {/* Group tasks by swimlane */}
        {swimlaneNames.map(groupName => {
          const showHeader = swimlaneNames.length > 1 || swimlaneNames[0] !== 'Default';
          return (
            <div 
              key={groupName} 
              className={styles.swimlaneGroup}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                if (!droppedId) return;
                
                const tasks = [...data.tasks];
                const draggedIdx = tasks.findIndex(t => t.id === droppedId);
                if (draggedIdx > -1) {
                  const [removed] = tasks.splice(draggedIdx, 1);
                  removed.swimlane = groupName;
                  
                  const swimlaneTasks = tasks.filter(t => (t.swimlane || 'Default') === groupName);
                  if (swimlaneTasks.length > 0) {
                    const lastSwimlaneTask = swimlaneTasks[swimlaneTasks.length - 1];
                    const lastIdx = tasks.findIndex(t => t.id === lastSwimlaneTask.id);
                    tasks.splice(lastIdx + 1, 0, removed);
                  } else {
                    tasks.push(removed);
                  }
                  onDataChange({ ...data, tasks });
                }
                setRowDraggableId(null);
                setDraggedTaskId(null);
              }}
            >
              {showHeader && (
                <div className={styles.swimlaneHeader}>{groupName}</div>
              )}
              {swimlaneGroups[groupName].map(task => (
                <div 
                  key={task.id} 
                  className={`${styles.taskRow} ${s.labelPosition === 'above' ? styles.taskRowLabelAbove : ''} ${s.barHeight === 'comfortable' ? styles.rowHeight_comfortable : ''} ${draggedTaskId === task.id ? styles.taskRowDragging : ''}`}
                  draggable={rowDraggableId === task.id}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', task.id);
                    setDraggedTaskId(task.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setRowDraggableId(null);
                    setDraggedTaskId(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                    if (!droppedId || droppedId === task.id) return;
                    
                    const tasks = [...data.tasks];
                    const draggedIdx = tasks.findIndex(t => t.id === droppedId);
                    if (draggedIdx > -1) {
                      const [removed] = tasks.splice(draggedIdx, 1);
                      removed.swimlane = task.swimlane || 'Default';
                      
                      const newTargetIdx = tasks.findIndex(t => t.id === task.id);
                      tasks.splice(newTargetIdx, 0, removed);
                      onDataChange({ ...data, tasks });
                    }
                    setRowDraggableId(null);
                    setDraggedTaskId(null);
                  }}
                >
                  <TaskBar
                    task={task}
                    gridStart={gridStart}
                    dayWidth={effectiveDayWidth}
                    barShape={s.barShape}
                    columns={columns}
                    barHeight={s.barHeight}
                    labelPosition={s.labelPosition}
                    showDurationLabel={s.showDurationLabel}
                    onUpdate={handleUpdateTask}
                    onDelete={handleDeleteTask}
                    onStartReorder={() => setRowDraggableId(task.id)}
                    onEndReorder={() => setRowDraggableId(null)}
                    isCritical={criticalPathIds.has(task.id)}
                    workingDaysMode={s.workingDaysMode}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      const boardEl = e.currentTarget.closest('.' + styles.board);
                      const rect = boardEl ? boardEl.getBoundingClientRect() : { left: 0, top: 0 };
                      const scrollLeft = boardEl ? boardEl.scrollLeft : 0;
                      const scrollTop = boardEl ? boardEl.scrollTop : 0;
                      
                      const menuWidth = 190;
                      const menuHeight = 90;
                      
                      const clickX = e.clientX - rect.left;
                      const clickY = e.clientY - rect.top;
                      
                      let x = clickX + scrollLeft;
                      let y = clickY + scrollTop;
                      
                      const visibleHeight = boardEl ? boardEl.clientHeight : window.innerHeight;
                      const visibleWidth = boardEl ? boardEl.clientWidth : window.innerWidth;
                      
                      if (clickY + menuHeight > visibleHeight) {
                        y = Math.max(y - menuHeight, scrollTop + 10);
                      }
                      if (clickX + menuWidth > visibleWidth) {
                        x = Math.max(x - menuWidth, scrollLeft + 10);
                      }
                      
                      setContextMenu({ x, y, task });
                    }}
                  />
                </div>
              ))}
            </div>
          );
        })}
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
            <div className={styles.inputGroup}>
              <span className={styles.inputLabel}>Depends On:</span>
              <select
                className={`${styles.addInput} ${styles.addInputSelect}`}
                value={newTaskDependency}
                onChange={(e) => {
                  const depId = e.target.value;
                  setNewTaskDependency(depId);
                  if (depId) {
                    const predecessor = data.tasks.find(t => t.id === depId);
                    if (predecessor) {
                      const addDaysFn = s.workingDaysMode ? addWorkingDays : addDays;
                      setNewTaskDate(addDaysFn(predecessor.startDate, predecessor.duration));
                    }
                  }
                }}
                aria-label="Depends on task"
              >
                <option value="">None</option>
                {data.tasks.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <button className={styles.addSubmit} type="submit">Add</button>
            <button className={styles.addCancel} type="button" onClick={() => setShowAddForm(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <>
            <button className={styles.addBtn} onClick={() => setShowAddForm(true)}>
              + Add Task
            </button>
            <button className={styles.addBtn} onClick={() => setShowBulkAdd(true)}>
              Paste Tasks
            </button>
          </>
        )}
      </div>

      {/* ── Context Menu ── */}
      {contextMenu && (
        <div 
          className={styles.contextMenu}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button 
            className={styles.contextMenuItem}
            onClick={() => {
              const task = contextMenu.task;
              setEditingTask(task);
              setEditFormState({
                name: task.name,
                startDate: task.startDate,
                duration: task.duration,
                color: task.color,
                dependsOn: task.dependsOn || '',
                progress: task.progress || 0,
                isMilestone: task.isMilestone || false,
                swimlane: task.swimlane || '',
                tagsString: Array.isArray(task.tags) ? task.tags.join(', ') : '',
                subtasks: task.subtasks || [],
              });
              setContextMenu(null);
            }}
          >
            ⚙️ Edit Task Details
          </button>
          <div className={styles.contextMenuDivider} />
          <button 
            className={`${styles.contextMenuItem} ${styles.contextMenuDanger}`}
            onClick={() => {
              handleDeleteTask(contextMenu.task.id);
              setContextMenu(null);
            }}
          >
            🗑️ Delete Task
          </button>
        </div>
      )}
      </div>

      {bulkTaskModal}

      {/* ── Cascade Warning Modal (US-11) ── */}
      {cascadePrompt && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <h3>Dependency Conflict</h3>
            <p>
              Moving this task overlaps with {cascadePrompt.affectedCount} dependent task{cascadePrompt.affectedCount > 1 ? 's' : ''}.
              Would you like to automatically shift downstream tasks to prevent overlapping?
            </p>
            <div className={styles.modalActions}>
              <button className={styles.modalCancel} onClick={cancelCascade}>Cancel Move</button>
              <button className={styles.modalConfirm} onClick={confirmCascade}>Yes, Auto-Shift</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Task Modal ── */}
      {editingTask && editFormState && (
        <div className={styles.modalOverlay} onClick={() => setEditingTask(null)}>
          <div className={`${styles.modalContent} ${styles.editModalContent}`} onClick={e => e.stopPropagation()}>
            <h3>Edit Task Details</h3>
            <form onSubmit={handleEditSubmit} className={styles.editModalForm}>
              <div className={styles.editModalColumns}>
                {/* Left Column: Basic Details & Colors */}
                <div className={styles.editModalLeftColumn}>
                  <div className={styles.inputGroupFull}>
                    <label className={styles.inputLabel}>Task Name:</label>
                    <input
                      className={styles.addInput}
                      type="text"
                      value={editFormState.name}
                      onChange={e => setEditFormState({ ...editFormState, name: e.target.value })}
                      required
                    />
                  </div>
                  
                  <div className={styles.editRow}>
                    <div className={styles.inputGroupFull}>
                      <label className={styles.inputLabel}>Start Date:</label>
                      <input
                        className={styles.addInput}
                        type="date"
                        value={editFormState.startDate}
                        onChange={e => setEditFormState({ ...editFormState, startDate: e.target.value })}
                        required
                      />
                    </div>
                    <div className={styles.inputGroupFull} style={{ display: 'flex', alignItems: 'center', marginTop: '24px' }}>
                      <label className={styles.inputLabel} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', margin: 0 }}>
                        <input
                          type="checkbox"
                          checked={editFormState.isMilestone}
                          onChange={e => setEditFormState({ ...editFormState, isMilestone: e.target.checked })}
                          style={{ marginRight: 8 }}
                        />
                        Milestone
                      </label>
                    </div>
                    {!editFormState.isMilestone && (
                      <div className={styles.inputGroupFull}>
                        <label className={styles.inputLabel}>Duration (days):</label>
                        <input
                          className={styles.addInput}
                          type="number"
                          min="1"
                          value={editFormState.duration}
                          onChange={e => setEditFormState({ ...editFormState, duration: e.target.value })}
                          required={!editFormState.isMilestone}
                        />
                      </div>
                    )}
                  </div>

                  <div className={styles.editRow}>
                    <div className={styles.inputGroupFull}>
                      <label className={styles.inputLabel}>Progress ({editFormState.progress || 0}%):</label>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        className={styles.rangeInput}
                        value={editFormState.progress || 0}
                        onChange={e => setEditFormState({ ...editFormState, progress: e.target.value })}
                      />
                    </div>
                    <div className={styles.inputGroupFull}>
                      <label className={styles.inputLabel}>Swimlane (Group):</label>
                      <input
                        className={styles.addInput}
                        type="text"
                        placeholder="e.g. Design, Frontend"
                        value={editFormState.swimlane || ''}
                        onChange={e => setEditFormState({ ...editFormState, swimlane: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.inputGroupFull}>
                    <label className={styles.inputLabel}>Tags (comma-separated):</label>
                    <input
                      className={styles.addInput}
                      type="text"
                      placeholder="e.g. Design, Urgent, API"
                      value={editFormState.tagsString || ''}
                      onChange={e => setEditFormState({ ...editFormState, tagsString: e.target.value })}
                    />
                  </div>

                  <div className={styles.inputGroupFull}>
                    <label className={styles.inputLabel}>Color:</label>
                    <div className={styles.colorPalette}>
                      {[
                        '#2f81f7', '#238636', '#a371f7', '#f778ba', 
                        '#f0883e', '#1f6feb', '#3fb950', '#d29922'
                      ].map(color => (
                        <div 
                          key={color}
                          className={styles.colorSwatch}
                          style={{ 
                            background: color, 
                            border: editFormState.color === color ? '2px solid white' : '2px solid transparent'
                          }}
                          onClick={() => setEditFormState({ ...editFormState, color })}
                        />
                      ))}
                      {/* Custom color input */}
                      <input 
                        type="color"
                        className={styles.customColorPicker}
                        value={editFormState.color}
                        onChange={e => setEditFormState({ ...editFormState, color: e.target.value })}
                        title="Choose custom color"
                      />
                    </div>
                  </div>
                </div>

                {/* Right Column: Dependencies & Sub-tasks */}
                <div className={styles.editModalRightColumn}>
                  <div className={styles.inputGroupFull}>
                    <label className={styles.inputLabel}>Depends On:</label>
                    <div className={styles.dependencyList}>
                      {data.tasks.filter(t => t.id !== editingTask.id).map(t => {
                        const currentDeps = Array.isArray(editFormState.dependsOn) ? editFormState.dependsOn : (editFormState.dependsOn ? [editFormState.dependsOn] : []);
                        const isChecked = currentDeps.includes(t.id);
                        
                        return (
                          <label key={t.id} className={styles.dependencyItem}>
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                let nextDeps = isChecked 
                                  ? currentDeps.filter(id => id !== t.id)
                                  : [...currentDeps, t.id];
                                
                                // Auto-adjust date based on the LATEST predecessor
                                let newStartDate = editFormState.startDate;
                                if (nextDeps.length > 0) {
                                  const addDaysFn = s.workingDaysMode ? addWorkingDays : addDays;
                                  const daysBetweenFn = s.workingDaysMode ? workingDaysBetween : daysBetween;
                                  let maxEnd = '';
                                  nextDeps.forEach(id => {
                                    const pred = data.tasks.find(p => p.id === id);
                                    if (pred) {
                                      const end = addDaysFn(pred.startDate, pred.duration);
                                      if (!maxEnd || daysBetweenFn(maxEnd, end) > 0) maxEnd = end;
                                    }
                                  });
                                  if (maxEnd && daysBetweenFn(newStartDate, maxEnd) > 0) newStartDate = maxEnd;
                                }
                                
                                setEditFormState({
                                  ...editFormState,
                                  dependsOn: nextDeps.length > 0 ? nextDeps : null,
                                  startDate: newStartDate
                                });
                              }}
                            />
                            <span>{t.name}</span>
                          </label>
                        );
                      })}
                      {data.tasks.filter(t => t.id !== editingTask.id).length === 0 && (
                        <div className={styles.emptyHint}>No other tasks to depend on.</div>
                      )}
                    </div>
                  </div>

                  <div className={styles.inputGroupFull}>
                    <label className={styles.inputLabel}>Sub-tasks Checklist:</label>
                    <div className={styles.subtasksList}>
                      {(editFormState.subtasks || []).map((sub, idx) => (
                        <div key={sub.id || idx} className={styles.subtaskEditRow}>
                          <input
                            type="checkbox"
                            checked={sub.completed}
                            onChange={e => {
                              const updated = [...(editFormState.subtasks || [])];
                              updated[idx] = { ...sub, completed: e.target.checked };
                              setEditFormState({ ...editFormState, subtasks: updated });
                            }}
                          />
                          <span className={sub.completed ? styles.subtaskTextCompleted : ''}>{sub.name}</span>
                          <button
                            type="button"
                            className={styles.subtaskDelete}
                            onClick={() => {
                              const updated = (editFormState.subtasks || []).filter((_, i) => i !== idx);
                              setEditFormState({ ...editFormState, subtasks: updated });
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                      
                      <div className={styles.subtaskAddInputRow}>
                        <input
                          type="text"
                          placeholder="Add a sub-task..."
                          className={styles.addInput}
                          id="new-subtask-input"
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const val = e.target.value.trim();
                              if (val) {
                                const newSub = { id: generateId(), name: val, completed: false };
                                setEditFormState({
                                  ...editFormState,
                                  subtasks: [...(editFormState.subtasks || []), newSub]
                                });
                                e.target.value = '';
                              }
                            }
                          }}
                        />
                        <button
                          type="button"
                          className={styles.subtaskAddBtn}
                          onClick={() => {
                            const input = document.getElementById('new-subtask-input');
                            if (input) {
                              const val = input.value.trim();
                              if (val) {
                                const newSub = { id: generateId(), name: val, completed: false };
                                setEditFormState({
                                  ...editFormState,
                                  subtasks: [...(editFormState.subtasks || []), newSub]
                                });
                                input.value = '';
                              }
                            }
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.modalActions} style={{ marginTop: '20px', borderTop: '1px solid var(--surface-border)', paddingTop: '16px' }}>
                <button type="button" className={styles.modalCancel} onClick={() => setEditingTask(null)}>Cancel</button>
                <button type="submit" className={styles.modalConfirm}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
