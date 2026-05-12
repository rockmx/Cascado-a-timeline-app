'use client';

import { useMemo } from 'react';
import { daysBetween } from '../../lib/utils';
import styles from './TimelineBoard.module.css';

// The exact pixel dimensions matching the CSS
const ROW_HEIGHT = 48; // .taskRow height
const ROW_CENTER_OFFSET = 24; // Half of row height
// (dayWidth is now passed as a prop)

/**
 * Draws sleek, cubic-bezier SVG lines connecting dependent tasks.
 * Placed inside the .lanes container in TimelineBoard.
 */
export default function DependencyOverlay({ tasks, gridStart, dayWidth }) {
  const lines = useMemo(() => {
    // ── OPTIMIZATION: Task Index Lookup Map ──
    // Instead of running .findIndex() over the entire array for every single task 
    // (which makes the algorithm O(N^2) and lags on massive timelines), 
    // we create a lookup dictionary once. This reduces complexity to O(N).
    const taskIndexMap = new Map();
    tasks.forEach((t, i) => taskIndexMap.set(t.id, i));

    return tasks
      .filter(t => t.dependsOn)
      .flatMap(task => {
        const dependsOnArr = Array.isArray(task.dependsOn) ? task.dependsOn : [task.dependsOn];
        
        return dependsOnArr.map(depId => {
          // Find the predecessor task object
          const predecessor = tasks.find(p => p.id === depId);
          if (!predecessor) return null;

          // Instantly look up the row indexes from our optimized map
          const targetIdx = taskIndexMap.get(task.id);
          const sourceIdx = taskIndexMap.get(predecessor.id);

        // ── CALCULATE SOURCE COORDINATES (Right edge of predecessor) ──
        // X = (days from grid start + duration) * pixels per day
        // Y = (row index * row height) + half row height (to center the line vertically)
        const sourceDaysFromStart = daysBetween(gridStart, predecessor.startDate);
        const sourceX = (sourceDaysFromStart + predecessor.duration) * dayWidth;
        const sourceY = (sourceIdx * ROW_HEIGHT) + ROW_CENTER_OFFSET;

        // ── CALCULATE TARGET COORDINATES (Left edge of dependent task) ──
        const targetDaysFromStart = daysBetween(gridStart, task.startDate);
        const targetX = targetDaysFromStart * dayWidth;
        const targetY = (targetIdx * ROW_HEIGHT) + ROW_CENTER_OFFSET;

        // ── DRAWING THE SVG PATH ──
        // We use a Cubic Bezier Curve to create a sleek "S" shaped elbow instead of harsh right angles.
        // SVG paths are just strings of drawing commands.
        // 'M' means "Move To" (puts the invisible pen down at the starting coordinates).
        // 'C' means "Curve To" (draws a curve to the final target, guided by two invisible 'control points').
        
        // We place the control points exactly halfway between the source and target horizontally.
        // This ensures the curve always bends elegantly in the middle of empty space.
        const curveOffset = Math.max(Math.abs(targetX - sourceX) / 2, 20); 
        
        const pathData = `M ${sourceX} ${sourceY} 
                          C ${sourceX + curveOffset} ${sourceY}, 
                            ${targetX - curveOffset} ${targetY}, 
                            ${targetX} ${targetY}`;

        return (
          <path
            key={`dep-${predecessor.id}-${task.id}`}
            d={pathData}
            fill="none"
            stroke="var(--text-muted)"
            opacity="0.4"
            strokeWidth="2"
            strokeDasharray="4 4" // Creates the dashed line effect
            className={styles.dependencyLine}
            markerEnd="url(#arrowhead)" // Attaches the arrow defined in the <defs> block below
          />
        );
      });
    }).filter(Boolean); // Remove nulls
  }, [tasks, gridStart, dayWidth]);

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
      </defs>
      {lines}
    </svg>
  );
}
