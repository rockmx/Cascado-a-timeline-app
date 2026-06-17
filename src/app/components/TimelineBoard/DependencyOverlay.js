'use client';

import { useMemo } from 'react';
import { daysBetween, addDays, addWorkingDays, workingDaysBetween } from '../../lib/utils';
import styles from './TimelineBoard.module.css';

// The exact pixel dimensions matching the CSS
const ROW_HEIGHT = 48; // .taskRow height
const ROW_CENTER_OFFSET = 24; // Half of row height
// (dayWidth is now passed as a prop)

/**
 * Draws sleek, cubic-bezier SVG lines connecting dependent tasks.
 * Placed inside the .lanes container in TimelineBoard.
 */
export default function DependencyOverlay({ tasks, gridStart, dayWidth, taskYMap, dependencyStyle = 'curved', criticalPathIds = new Set(), columns = [], workingDaysMode = false }) {
  const lines = useMemo(() => {
    return tasks
      .filter(t => t.dependsOn)
      .flatMap(task => {
        const dependsOnArr = Array.isArray(task.dependsOn) ? task.dependsOn : [task.dependsOn];
        
        return dependsOnArr.map(depId => {
          const predecessor = tasks.find(p => p.id === depId);
          if (!predecessor) return null;

        const addDaysFn = workingDaysMode ? addWorkingDays : addDays;
        const daysBetweenFn = workingDaysMode ? workingDaysBetween : daysBetween;

        const predEndDate = predecessor.isMilestone ? predecessor.startDate : addDaysFn(predecessor.startDate, predecessor.duration);
        const gap = daysBetweenFn(predEndDate, task.startDate);
        const isCritical = criticalPathIds.has(predecessor.id) && 
                           criticalPathIds.has(task.id) && 
                           (gap <= 3);

        // Helper to find column index (defaults to calendar days if columns not loaded)
        const getColIndex = (dateStr) => {
          if (!columns || columns.length === 0) {
            return daysBetweenFn(gridStart, dateStr);
          }
          const idx = columns.indexOf(dateStr);
          if (idx !== -1) return idx;
          
          const nextIdx = columns.findIndex(d => d >= dateStr);
          if (nextIdx !== -1) return nextIdx;
          return columns.length;
        };

        // ── CALCULATE SOURCE COORDINATES (Right edge of predecessor) ──
        const startIdx = getColIndex(predecessor.startDate);
        const endIdx = predecessor.isMilestone ? startIdx + 1 : getColIndex(predEndDate);
        const sourceX = predecessor.isMilestone ? (startIdx * dayWidth + dayWidth / 2) : (endIdx * dayWidth);
        const sourceY = taskYMap[predecessor.id];

        // ── CALCULATE TARGET COORDINATES (Left edge of dependent task) ──
        const targetIdx = getColIndex(task.startDate);
        const targetX = task.isMilestone ? (targetIdx * dayWidth + dayWidth / 2) : (targetIdx * dayWidth);
        const targetY = taskYMap[task.id];

        if (sourceY === undefined || targetY === undefined) return null;

        // ── DRAWING THE SVG PATH ──
        let pathData = '';
        
        if (dependencyStyle === 'straight') {
          pathData = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
        } else if (dependencyStyle === 'right-angle') {
          const midX = sourceX + Math.max((targetX - sourceX) / 2, 20);
          pathData = `M ${sourceX} ${sourceY} L ${midX} ${sourceY} L ${midX} ${targetY} L ${targetX} ${targetY}`;
        } else {
          const curveOffset = Math.max(Math.abs(targetX - sourceX) / 2, 20); 
          pathData = `M ${sourceX} ${sourceY} 
                      C ${sourceX + curveOffset} ${sourceY}, 
                        ${targetX - curveOffset} ${targetY}, 
                        ${targetX} ${targetY}`;
        }

        return (
          <path
            key={`dep-${predecessor.id}-${task.id}`}
            d={pathData}
            fill="none"
            stroke={isCritical ? "var(--color-critical, #ff007f)" : "var(--text-muted)"}
            opacity={isCritical ? "1" : "0.4"}
            strokeWidth={isCritical ? "3" : "2"}
            strokeDasharray={isCritical ? "none" : "4 4"}
            className={isCritical ? styles.dependencyLineCritical : styles.dependencyLine}
            markerEnd={isCritical ? "url(#critical-arrowhead)" : "url(#arrowhead)"}
            filter={isCritical ? "url(#glow)" : undefined}
          />
        );
      });
    }).filter(Boolean);
  }, [tasks, gridStart, dayWidth, taskYMap, dependencyStyle, criticalPathIds, columns, workingDaysMode]);

  if (lines.length === 0) return null;

  return (
    <svg 
      className={styles.dependencyOverlay} 
      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 4 }}
    >
      <defs>
        <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <polygon points="0 0, 6 3, 0 6" fill="var(--text-muted)" />
        </marker>
        <marker id="critical-arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <polygon points="0 0, 6 3, 0 6" fill="var(--color-critical, #ff007f)" />
        </marker>
        {/* Neon Glow Filter */}
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      {lines}
    </svg>
  );
}
