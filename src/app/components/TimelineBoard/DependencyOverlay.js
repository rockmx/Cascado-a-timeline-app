'use client';

import { useMemo } from 'react';
import { daysBetween } from '../../lib/utils';
import styles from './TimelineBoard.module.css';

// The exact pixel dimensions matching the CSS
const ROW_HEIGHT = 48; // .taskRow height
const ROW_CENTER_OFFSET = 24; // Half of row height
const DAY_WIDTH = 40; // Same as TimelineBoard

/**
 * Draws sleek, cubic-bezier SVG lines connecting dependent tasks.
 * Placed inside the .lanes container in TimelineBoard.
 */
export default function DependencyOverlay({ tasks, gridStart }) {
  const lines = useMemo(() => {
    return tasks
      .filter(t => t.dependsOn)
      .map(task => {
        // Find the predecessor task
        const predecessor = tasks.find(p => p.id === task.dependsOn);
        if (!predecessor) return null;

        // Calculate index (row) for both tasks
        const targetIdx = tasks.findIndex(t => t.id === task.id);
        const sourceIdx = tasks.findIndex(t => t.id === predecessor.id);

        // SOURCE coordinates (Right edge of predecessor)
        const sourceDaysFromStart = daysBetween(gridStart, predecessor.startDate);
        const sourceX = (sourceDaysFromStart + predecessor.duration) * DAY_WIDTH;
        const sourceY = (sourceIdx * ROW_HEIGHT) + ROW_CENTER_OFFSET;

        // TARGET coordinates (Left edge of dependent task)
        const targetDaysFromStart = daysBetween(gridStart, task.startDate);
        const targetX = targetDaysFromStart * DAY_WIDTH;
        const targetY = (targetIdx * ROW_HEIGHT) + ROW_CENTER_OFFSET;

        // SVG Path: Cubic Bezier curve for a smooth "elbow"
        // M: Move to source
        // C: Curve to target with two control points
        // The control points are halfway horizontally between source and target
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
            stroke="rgba(255, 255, 255, 0.25)"
            strokeWidth="2"
            strokeDasharray="4 4" // Dashed line for dependencies
            className={styles.dependencyLine}
            markerEnd="url(#arrowhead)" // Optional: if we want an arrow
          />
        );
      })
      .filter(Boolean); // Remove nulls
  }, [tasks, gridStart]);

  if (lines.length === 0) return null;

  return (
    <svg 
      className={styles.dependencyOverlay} 
      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 4 }}
    >
      <defs>
        <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <polygon points="0 0, 6 3, 0 6" fill="rgba(255, 255, 255, 0.4)" />
        </marker>
      </defs>
      {lines}
    </svg>
  );
}
