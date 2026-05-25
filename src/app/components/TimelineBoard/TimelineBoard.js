'use client';

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { today, addDays, getTaskColor, generateId, daysBetween, isWeekend } from '../../lib/utils';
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
 * Format a date string as "Mon 5" or "Tue 12" for the column headers.
 */
function formatColumnDate(dateStr, dayWidth) {
  const d = new Date(dateStr);
  if (dayWidth < 10) {
    // Months view: Show "Oct '26"
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }
  if (dayWidth < 25) {
    // Weeks view: Show "Oct 12"
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  // Days view: Show "Mon 5"
  const day = d.toLocaleDateString('en-US', { weekday: 'short' });
  return `${day} ${d.getDate()}`;
}

/**
 * Calculate the visible date range for the grid.
 * We want the grid to show all tasks, but also provide a little "padding"
 * before the first task and after the last task so it doesn't look cramped.
 * 
 * @param {Array} tasks - List of task objects
 * @returns {Object} { startDate: DateString, totalDays: Number }
 */
function getDateRange(tasks) {
  const todayStr = today();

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
  const endDates = tasks.map(t => addDays(t.startDate, t.duration)).sort();
  const latestEnd = endDates[endDates.length - 1];

  // Add padding days so tasks don't start/end exactly flush with the grid boundaries
  const startDate = addDays(earliest, -PAD_DAYS);
  const endDate = addDays(latestEnd, PAD_DAYS);
  
  // Calculate total days between start and end. 
  // We enforce a minimum of 14 days so the board never looks tiny.
  const totalDays = Math.max(daysBetween(startDate, endDate), 14);

  return { startDate, totalDays };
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
  barShape = 'rounded', barHeight = 'normal', labelPosition = 'inside', showDurationLabel = false }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(task.name);
  const [isDragging, setIsDragging] = useState(false);
  const [isExiting, setIsExiting] = useState(false); // For exit animation (US-09)
  const [dragPreview, setDragPreview] = useState(null); // Local state during drag to prevent grid jumping
  const inputRef = useRef(null);

  // Position and width calculated from dates:
  // We use dragPreview if the user is currently dragging, otherwise the saved task data.
  const displayStart = dragPreview ? dragPreview.startDate : task.startDate;
  const displayDuration = dragPreview ? dragPreview.duration : task.duration;

  const leftPx = daysBetween(gridStart, displayStart) * dayWidth;
  const widthPx = Math.max(displayDuration * dayWidth, dayWidth);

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

    // 1. Record the exact pixel where the mouse clicked down
    const startX = e.clientX;
    // 2. Record the original date of the task before the drag started
    const originalDate = task.startDate;
    // 3. Keep track of how many "days" the mouse has moved.
    //    We do this so we only trigger a React state update when a full day boundary is crossed.
    let lastDeltaDays = 0; 
    
    setIsDragging(true); // Triggers CSS classes (e.g., shadow, cursor change)

    // This runs every time the mouse moves even 1 pixel
    const handleMouseMove = (moveEvent) => {
      // Calculate total pixels moved from original click
      const deltaX = moveEvent.clientX - startX;
      
      // Convert pixels to days (e.g. if we moved 80px and DAY_WIDTH is 40px, that's 2 days)
      // Math.round ensures it snaps smoothly to the nearest day column.
      const deltaDays = Math.round(deltaX / dayWidth);
      
      // OPTIMIZATION: Only tell React to update the data if the day count ACTUALLY changed.
      // If we move 1 pixel, deltaDays is still 0. This prevents hundreds of useless re-renders.
      if (deltaDays !== lastDeltaDays) {
        lastDeltaDays = deltaDays;
        
        // Calculate the new date by adding the delta days to the original start date
        const newDate = addDays(originalDate, deltaDays);
        
        // Update local preview state instead of sending to main board immediately
        setDragPreview({ startDate: newDate, duration: task.duration });
      }
    };

    // When the mouse is released, apply the final change to the main board
    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      
      // If the task was actually moved, commit the final change
      if (lastDeltaDays !== 0) {
        onUpdate(task.id, { startDate: addDays(originalDate, lastDeltaDays) });
      }
      setDragPreview(null);
    };

    // Attach listeners to the whole document so dragging doesn't break if the mouse leaves the task bar
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // ── Resize to change duration (Right edge) (US-07) ──
  // Similar logic to dragging, but we are only dragging the right edge, which changes duration.
  const handleResizeStart = (e) => {
    e.preventDefault();
    e.stopPropagation(); // VERY IMPORTANT: Stop the event here so it doesn't trigger handleDragStart on the parent!

    const startX = e.clientX;
    const originalDuration = task.duration;
    let lastDeltaDays = 0;

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaDays = Math.round(deltaX / dayWidth);
      
      if (deltaDays !== lastDeltaDays) {
        lastDeltaDays = deltaDays;
        // Calculate new duration, but prevent tasks from becoming 0 or negative days long
        const newDuration = Math.max(originalDuration + deltaDays, 1);
        setDragPreview({ startDate: task.startDate, duration: newDuration });
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      
      if (lastDeltaDays !== 0) {
        const finalDuration = Math.max(originalDuration + lastDeltaDays, 1);
        onUpdate(task.id, { duration: finalDuration });
      }
      setDragPreview(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // ── Resize from Left Edge ──
  // Pulling left increases duration and moves start date earlier.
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
        
        // We cannot reduce duration below 1 day.
        const maxDelta = originalDuration - 1; 
        const safeDelta = Math.min(deltaDays, maxDelta); // Can't push start date past the end date
        
        const newDuration = originalDuration - safeDelta;
        const newStart = addDays(originalStartDate, safeDelta);
        
        setDragPreview({ startDate: newStart, duration: newDuration });
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      
      if (lastDeltaDays !== 0) {
        const safeDelta = Math.min(lastDeltaDays, originalDuration - 1);
        onUpdate(task.id, { 
          duration: originalDuration - safeDelta, 
          startDate: addDays(originalStartDate, safeDelta) 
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
        ${styles[`barShape_${barShape}`] || ''}
        ${styles[`barHeight_${barHeight}`] || ''}
        ${labelPosition === 'above' ? styles.labelAbove : ''}
        ${isDragging ? styles.taskBarDragging : ''}
        ${isExiting ? styles.taskBarExiting : ''}
      `}
      style={{
        left: `${leftPx}px`,
        width: `${widthPx}px`,
        background: task.color,
      }}
      onMouseDown={handleDragStart}
      onKeyDown={handleKeyDown}
      onContextMenu={onContextMenu}
      tabIndex={0}
      role="button"
      aria-label={`Task: ${task.name}, ${task.duration} day${task.duration === 1 ? '' : 's'}. Click name to edit, right-click for options.`}
      title={`${task.name} — ${task.duration} day${task.duration === 1 ? '' : 's'}`}
    >
      {/* Left Resize Handle */}
      <div
        className={`${styles.resizeHandle} ${styles.resizeHandleLeft}`}
        onMouseDown={handleLeftResizeStart}
      />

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
          className={styles.taskName}
          onClick={(e) => { e.stopPropagation(); startEditing(); }}
          onMouseDown={(e) => e.stopPropagation()} // Don't trigger drag when clicking name
        >
          {task.name}
        </span>
      )}

      {/* Duration label on the bar (optional) */}
      {showDurationLabel && !isEditing && (
        <span className={styles.durationLabel}>{task.duration}d</span>
      )}

      {/* Right Resize Handle */}
      <div
        className={`${styles.resizeHandle} ${styles.resizeHandleRight}`}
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
export default function TimelineBoard({ data, onDataChange, dayWidth = 40, settings = {} }) {
  // Merge with safe defaults so the component never crashes on missing keys
  const s = {
    showWeekends: true, showDependencyLines: true, showTodayMarker: true,
    columnBorderStyle: 'solid', barShape: 'rounded', barHeight: 'normal',
    labelPosition: 'inside', showDurationLabel: false, defaultDuration: 3,
    workingDaysMode: false, dateDisplayFormat: 'short',
    ...settings,
  };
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

  // Close Context Menu when clicking anywhere else
  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    document.addEventListener('click', closeMenu);
    return () => document.removeEventListener('click', closeMenu);
  }, []);

  // Calculate the visible date range based on the tasks
  const { startDate: gridStart, totalDays } = useMemo(
    () => getDateRange(data.tasks),
    [data.tasks]
  );

  // Generate an array of date strings, filtering out weekends if workingDaysMode is on
  const columns = useMemo(() => {
    const all = Array.from({ length: totalDays }, (_, i) => addDays(gridStart, i));
    // In working days mode, weekend columns are hidden entirely
    return s.workingDaysMode ? all.filter(d => !isWeekend(d)) : all;
  }, [gridStart, totalDays, s.workingDaysMode]);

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
        
        // ── 1. Check Backward Conflict: Did we drag THIS task past its PREDECESSORS? ──
        const newDependsOn = changes.dependsOn !== undefined ? changes.dependsOn : task.dependsOn;
        const dependsOnArr = Array.isArray(newDependsOn) ? newDependsOn : (newDependsOn ? [newDependsOn] : []);
        
        if (dependsOnArr.length > 0) {
          let maxPredEndDate = '';
          for (const depId of dependsOnArr) {
            const predecessor = data.tasks.find(t => t.id === depId);
            if (predecessor) {
              const predEndDate = addDays(predecessor.startDate, predecessor.duration);
              if (!maxPredEndDate || daysBetween(maxPredEndDate, predEndDate) > 0) {
                maxPredEndDate = predEndDate;
              }
            }
          }
          
          if (maxPredEndDate) {
            const thisNewStart = changes.startDate || task.startDate;
            if (daysBetween(thisNewStart, maxPredEndDate) > 0) {
              changes.startDate = maxPredEndDate;
            }
          }
        }

        // Calculate what the "new" end date of this task will be if we apply the changes
        const newStart = changes.startDate || task.startDate;
        const newDuration = changes.duration || task.duration;
        const newEndDateStr = addDays(newStart, newDuration);
        
        // ── 2. Check Forward Conflict: Did we drag THIS task into its DEPENDENTS? ──
        // Find all tasks that DIRECTLY depend on this one.
        const directDependents = data.tasks.filter(t => {
          return Array.isArray(t.dependsOn) ? t.dependsOn.includes(taskId) : t.dependsOn === taskId;
        });
        
        // For each dependent, check if our new end date is pushing into their start date.
        // Finish-to-Start means Task B must start on or after Task A ends.
        for (const dep of directDependents) {
          const overlapDays = daysBetween(dep.startDate, newEndDateStr);
          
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
  }, [data.tasks, onDataChange]);

  // ── Handle Cascade Confirmation (US-12) ──
  // This runs if the user clicks "Yes, Auto-Shift" in the warning modal.
  const confirmCascade = () => {
    if (!cascadePrompt) return;
    
    const { taskId, changes, deltaDays } = cascadePrompt;
    
    // 1. Get the IDs of EVERY task down the chain that needs to be shifted.
    // We convert it to a Set for ultra-fast O(1) lookups during the map loop below.
    const tasksToUpdate = new Set(getDownstreamTasks(taskId, data.tasks).map(t => t.id));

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
            return { ...t, startDate: addDays(t.startDate, deltaDays) };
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
      duration: Math.max(parseInt(editFormState.duration) || 1, 1),
      color: editFormState.color,
      dependsOn: editFormState.dependsOn || null,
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
      let maxPredEndDate = '';
      for (const depId of depArr) {
        const predecessor = data.tasks.find(t => t.id === depId);
        if (predecessor) {
          const predEndDate = addDays(predecessor.startDate, predecessor.duration);
          if (!maxPredEndDate || daysBetween(maxPredEndDate, predEndDate) > 0) {
            maxPredEndDate = predEndDate;
          }
        }
      }
      if (maxPredEndDate && daysBetween(finalStartDate, maxPredEndDate) > 0) {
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

  const gridWidth = totalDays * dayWidth;

  return (
    <div className={styles.board}>
      {/* ── Date header row ── */}
      <div className={styles.dateHeader} style={{ width: `${gridWidth}px` }}>
        {columns.map((dateStr) => (
          <div
            key={dateStr}
            className={`
              ${styles.dateCell}
              ${s.showTodayMarker && dateStr === todayStr ? styles.dateCellToday : ''}
              ${!s.workingDaysMode && isWeekend(dateStr) ? styles.dateCellWeekend : ''}
            `}
            style={{ width: `${dayWidth}px` }}
          >
            {/* 
              Intelligent Labeling based on zoom:
              - Full: Show every day
              - Weeks: Show only Monday or first day
              - Months: Show only 1st of month
            */}
            {(dayWidth >= 30 || 
              (dayWidth >= 10 && new Date(dateStr).getDay() === 1) || 
              (new Date(dateStr).getDate() === 1)) && 
              formatColumnDate(dateStr, dayWidth)}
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
              className={`
                ${styles.gridLine}
                ${s.showTodayMarker && dateStr === todayStr ? styles.gridLineToday : ''}
                ${!s.workingDaysMode && isWeekend(dateStr) ? styles.gridLineWeekend : ''}
                ${s.columnBorderStyle === 'dashed' ? styles.gridLineDashed : ''}
                ${s.columnBorderStyle === 'none' ? styles.gridLineNone : ''}
              `}
              style={{ width: `${dayWidth}px` }}
            />
          ))}
        </div>

        {/* Dependency overlay — hidden if user toggles it off */}
        {s.showDependencyLines && (
          <DependencyOverlay tasks={data.tasks} gridStart={gridStart} dayWidth={dayWidth} />
        )}

        {/* One row per task */}
        {data.tasks.map((task) => (
          <div key={task.id} className={styles.taskRow}>
            <TaskBar
              task={task}
              gridStart={gridStart}
              dayWidth={dayWidth}
              barShape={s.barShape}
              barHeight={s.barHeight}
              labelPosition={s.labelPosition}
              showDurationLabel={s.showDurationLabel}
              onUpdate={handleUpdateTask}
              onDelete={handleDeleteTask}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  task: task
                });
              }}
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
                      setNewTaskDate(addDays(predecessor.startDate, predecessor.duration));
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
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <h3>Edit Task Details</h3>
            <form onSubmit={handleEditSubmit} className={styles.editModalForm}>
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
                <div className={styles.inputGroupFull}>
                  <label className={styles.inputLabel}>Duration (days):</label>
                  <input
                    className={styles.addInput}
                    type="number"
                    min="1"
                    value={editFormState.duration}
                    onChange={e => setEditFormState({ ...editFormState, duration: e.target.value })}
                    required
                  />
                </div>
              </div>
              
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
                              let maxEnd = '';
                              nextDeps.forEach(id => {
                                const pred = data.tasks.find(p => p.id === id);
                                if (pred) {
                                  const end = addDays(pred.startDate, pred.duration);
                                  if (!maxEnd || daysBetween(maxEnd, end) > 0) maxEnd = end;
                                }
                              });
                              if (maxEnd && daysBetween(newStartDate, maxEnd) > 0) newStartDate = maxEnd;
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
                  {data.tasks.length <= 1 && <div className={styles.emptyHint}>No other tasks to depend on.</div>}
                </div>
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
                </div>
              </div>

              <div className={styles.modalActions}>
                <button type="button" className={styles.modalCancel} onClick={() => setEditingTask(null)}>Cancel</button>
                <button type="submit" className={styles.modalConfirm}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                dependsOn: task.dependsOn || ''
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
  );
}
