'use client';

import { useEffect, useRef, useState } from 'react';
import { addDays, generateId, getTaskColor, today } from '../../lib/utils';
import styles from './TimelineBoard.module.css';

const SCHEDULE_SEQUENTIAL = 'sequential';
const SCHEDULE_SAME_START = 'same-start';

function normalizeDuration(value) {
  return Math.max(Math.ceil(Number(value)) || 0, 0);
}

function validatePreviewRow(row) {
  const hasName = row.name.trim().length > 0;
  const hasValidDuration = normalizeDuration(row.duration) >= 1;
  return hasName && hasValidDuration ? '' : 'Add a task name and a duration of at least 1 day.';
}

function parseBulkTaskLine(line, index) {
  const cleaned = line
    .trim()
    .replace(/^[-*•]\s*/, '')
    .replace(/^\d+[.)]\s*/, '');

  if (!cleaned) return null;

  const match = cleaned.match(/^(.*?)(?:\s*[-–—:]\s*|\s+)(\d+(?:\.\d+)?)\s*(d|day|days)?\s*$/i);
  const row = match
    ? { name: match[1].trim(), duration: normalizeDuration(match[2]) }
    : { name: cleaned, duration: 1 };

  return {
    id: generateId(),
    lineNumber: index + 1,
    ...row,
    error: validatePreviewRow(row),
  };
}

function createImportedTasks(rows, existingTaskCount, startDate, scheduleMode) {
  let nextStartDate = startDate || today();

  return rows.map((row, index) => {
    const taskStartDate = scheduleMode === SCHEDULE_SAME_START ? (startDate || today()) : nextStartDate;
    const duration = normalizeDuration(row.duration);

    if (scheduleMode === SCHEDULE_SEQUENTIAL) {
      nextStartDate = addDays(taskStartDate, duration);
    }

    return {
      id: generateId(),
      name: row.name.trim(),
      startDate: taskStartDate,
      duration,
      color: getTaskColor(existingTaskCount + index),
      dependsOn: null,
    };
  });
}

export default function BulkTaskImport({ tasks, onAddTasks, onClose }) {
  const [bulkTaskText, setBulkTaskText] = useState('');
  const [previewRows, setPreviewRows] = useState([]);
  const [startDate, setStartDate] = useState(() => {
    const lastTask = tasks[tasks.length - 1];
    return lastTask ? addDays(lastTask.startDate, lastTask.duration) : today();
  });
  const [scheduleMode, setScheduleMode] = useState(SCHEDULE_SEQUENTIAL);
  const [warning, setWarning] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const closeImport = () => {
    setBulkTaskText('');
    setPreviewRows([]);
    setStartDate(today());
    setScheduleMode(SCHEDULE_SEQUENTIAL);
    setWarning('');
    onClose();
  };

  const handlePreviewTasks = (e) => {
    e.preventDefault();

    const rows = bulkTaskText
      .split('\n')
      .map(parseBulkTaskLine)
      .filter(Boolean);

    if (rows.length === 0) {
      setWarning('Paste at least one task to preview.');
      return;
    }

    const lastTask = tasks[tasks.length - 1];
    setPreviewRows(rows);
    setStartDate(lastTask ? addDays(lastTask.startDate, lastTask.duration) : today());
    setWarning('');
  };

  const updatePreviewRow = (rowId, changes) => {
    setPreviewRows(prev => prev.map(row => {
      if (row.id !== rowId) return row;
      const next = { ...row, ...changes };
      return {
        ...next,
        duration: normalizeDuration(next.duration),
        error: validatePreviewRow(next),
      };
    }));
  };

  const removePreviewRow = (rowId) => {
    setPreviewRows(prev => prev.filter(row => row.id !== rowId));
  };

  const handleConfirmTasks = (e) => {
    e.preventDefault();

    const validRows = previewRows
      .map(row => ({
        ...row,
        name: row.name.trim(),
        duration: normalizeDuration(row.duration),
      }))
      .filter(row => row.name && row.duration >= 1);

    if (validRows.length === 0) {
      setWarning('Fix or remove invalid rows before adding tasks.');
      return;
    }

    const existingNames = new Set(tasks.map(task => task.name.toLowerCase()));
    const uniqueRows = validRows.filter(row => {
      const key = row.name.toLowerCase();
      if (existingNames.has(key)) return false;
      existingNames.add(key);
      return true;
    });
    const skippedCount = validRows.length - uniqueRows.length;

    if (uniqueRows.length === 0) {
      setWarning('All valid pasted tasks already exist in this timeline.');
      return;
    }

    const tasksToAdd = createImportedTasks(uniqueRows, tasks.length, startDate, scheduleMode);
    onAddTasks(tasksToAdd);

    if (skippedCount > 0) {
      setWarning(`${tasksToAdd.length} task${tasksToAdd.length === 1 ? '' : 's'} added. ${skippedCount} duplicate ${skippedCount === 1 ? 'task was' : 'tasks were'} skipped.`);
      setPreviewRows([]);
      setBulkTaskText('');
      return;
    }

    closeImport();
  };

  const invalidCount = previewRows.filter(row => row.error).length;
  const validCount = previewRows.length - invalidCount;

  return (
    <div className={styles.modalOverlay} onClick={closeImport}>
      <div className={`${styles.modalContent} ${styles.bulkModalContent}`} onClick={e => e.stopPropagation()}>
        <h3>Paste tasks</h3>
        {previewRows.length === 0 ? (
          <>
            <p className={styles.modalHint}>
              Add one task per line. Include a duration at the end when you know it.
            </p>
            <form onSubmit={handlePreviewTasks} className={styles.bulkForm}>
              <textarea
                ref={inputRef}
                className={styles.bulkTextarea}
                value={bulkTaskText}
                onChange={(e) => {
                  setBulkTaskText(e.target.value);
                  setWarning('');
                }}
                placeholder={`Research users - 2 days\nDesign prototype: 3\n1. Build first version 5 days\n- QA pass - 1 day`}
                rows={7}
              />
              {warning && <div className={styles.bulkWarning}>{warning}</div>}
              <div className={styles.modalActions}>
                <button type="button" className={styles.modalCancel} onClick={closeImport}>Cancel</button>
                <button type="submit" className={styles.modalConfirm}>Preview Tasks</button>
              </div>
            </form>
          </>
        ) : (
          <form onSubmit={handleConfirmTasks} className={styles.bulkForm}>
            <div className={styles.bulkControls}>
              <label className={styles.inputGroupFull}>
                <span className={styles.inputLabel}>First task start date</span>
                <input
                  className={styles.addInput}
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </label>
              <label className={styles.inputGroupFull}>
                <span className={styles.inputLabel}>Schedule mode</span>
                <select
                  className={styles.addInput}
                  value={scheduleMode}
                  onChange={(e) => setScheduleMode(e.target.value)}
                >
                  <option value={SCHEDULE_SEQUENTIAL}>Sequential</option>
                  <option value={SCHEDULE_SAME_START}>Same start date</option>
                </select>
              </label>
            </div>

            <div className={styles.bulkSummary}>
              {validCount} valid task{validCount === 1 ? '' : 's'}
              {invalidCount > 0 ? `, ${invalidCount} row${invalidCount === 1 ? '' : 's'} need attention` : ''}
            </div>

            <div className={styles.bulkPreviewTable}>
              <div className={styles.bulkPreviewHeader}>
                <span>Task</span>
                <span>Days</span>
                <span>Check</span>
                <span></span>
              </div>
              {previewRows.map(row => (
                <div key={row.id} className={`${styles.bulkPreviewRow} ${row.error ? styles.bulkPreviewRowInvalid : ''}`}>
                  <input
                    className={styles.addInput}
                    value={row.name}
                    onChange={(e) => updatePreviewRow(row.id, { name: e.target.value })}
                    aria-label={`Task name from line ${row.lineNumber}`}
                  />
                  <input
                    className={styles.addInput}
                    type="number"
                    min="1"
                    max="365"
                    value={row.duration}
                    onChange={(e) => updatePreviewRow(row.id, { duration: e.target.value })}
                    aria-label={`Duration from line ${row.lineNumber}`}
                  />
                  <span className={styles.bulkRowStatus}>
                    {row.error ? (
                      <>
                        <span className={styles.bulkStatusIcon} aria-hidden="true">!</span>
                        Not a valid entry
                      </>
                    ) : (
                      <>
                        <span className={styles.bulkStatusIcon} aria-hidden="true">✓</span>
                        Ready
                      </>
                    )}
                  </span>
                  <button
                    className={styles.bulkRemoveBtn}
                    type="button"
                    onClick={() => removePreviewRow(row.id)}
                    aria-label={`Remove line ${row.lineNumber}`}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {warning && <div className={styles.bulkWarning}>{warning}</div>}
            <div className={styles.modalActions}>
              <button type="button" className={styles.modalCancel} onClick={() => setPreviewRows([])}>Back</button>
              <button type="button" className={styles.modalCancel} onClick={closeImport}>Cancel</button>
              <button type="submit" className={styles.modalConfirm}>Add Valid Tasks</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
