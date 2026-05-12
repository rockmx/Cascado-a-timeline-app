'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTimelineIndex } from './lib/storage';
import EmptyState from './components/EmptyState/EmptyState';
import TimelineCard from './components/TimelineCard/TimelineCard';
import HelpButton from './components/HelpButton/HelpButton';
import styles from './dashboard.module.css';

export default function DashboardPage() {
  const router = useRouter();
  const { timelines, loaded, createTimeline, deleteTimeline, renameTimeline, duplicateTimeline } = useTimelineIndex();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showChoice, setShowChoice] = useState(false);
  const [globalTheme, setGlobalTheme] = useState('sleek');

  // Load theme on mount
  useEffect(() => {
    const saved = localStorage.getItem('cascado_global_theme') || 'sleek';
    setGlobalTheme(saved);
  }, []);

  // Sync theme to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', globalTheme);
    localStorage.setItem('cascado_global_theme', globalTheme);
  }, [globalTheme]);

  const toggleTheme = () => setGlobalTheme(t => t === 'sleek' ? 'poppy' : 'sleek');

  const handleCreate = (method) => {
    if (method === 'ai') {
      alert('AI Generation is coming soon! We are currently finalizing the AI engine.');
      return;
    }
    
    // We'll create it with a default name, and they can rename it in the editor
    const id = createTimeline('Untitled Timeline');
    if (id) {
      router.push(`/editor/${id}`);
    }
    setShowChoice(false);
  };

  const handleDelete = () => {
    if (deleteTarget) {
      deleteTimeline(deleteTarget.id);
      setDeleteTarget(null);
    }
  };

  if (!loaded) {
    return (
      <div className={styles.dashboard}>
        <div className={styles.header}>
        <div>
          <div className={styles.logo}>Cascado</div>
          <div className={styles.tagline}>Loading...</div>
        </div>
        </div>
      </div>
    );
  }

  const hasTimelines = timelines.length > 0;

  return (
    <div className={styles.dashboard}>
      <div className={styles.header}>
        <div>
          <div className={styles.logo}>Cascado</div>
          <div className={styles.tagline}>Beautiful timelines, designed to impress.</div>
        </div>
        <button className={styles.themeBtn} onClick={toggleTheme}>
          Switch Theme
        </button>
      </div>

      {/* US-01: Empty state */}
      {!hasTimelines && <EmptyState onCreate={handleCreate} />}

      {/* US-02: Timeline grid */}
      {hasTimelines && (
        <>
          <div className={styles.gridHeader}>
            <h2 className={styles.gridTitle}>Your Timelines</h2>
          </div>
          <div className={styles.grid}>
            <button className={styles.newCard} onClick={() => setShowChoice(true)} aria-label="Create a new timeline">
              <span className={styles.newIcon}>+</span>
              <span className={styles.newLabel}>New Timeline</span>
            </button>
            {timelines.map((tl) => (
              <TimelineCard
                key={tl.id}
                timeline={tl}
                onRename={renameTimeline}
                onDuplicate={duplicateTimeline}
                onDelete={() => setDeleteTarget(tl)}
                onClick={(id) => router.push(`/editor/${id}`)}
              />
            ))}
          </div>
        </>
      )}

      {/* US-03: Delete confirmation */}
      {deleteTarget && (
        <div className={styles.overlay} onClick={() => setDeleteTarget(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalTitle}>Delete timeline?</div>
            <div className={styles.modalText}>
              &ldquo;{deleteTarget.name}&rdquo; will be permanently deleted. This cannot be undone.
            </div>
            <div className={styles.modalActions}>
              <button className={styles.modalCancel} onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className={styles.modalDelete} onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Choice modal for returning users */}
      {showChoice && (
        <div className={styles.overlay} onClick={() => setShowChoice(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.choiceTitle}>New Timeline</div>
            <div className={styles.choiceRow}>
              <button className={styles.choiceCard} onClick={() => handleCreate('scratch')}>
                <span className={styles.choiceIcon}>📋</span>
                <span className={styles.choiceLabel}>From Scratch</span>
                <span className={styles.choiceDesc}>Build manually</span>
              </button>
              <button className={styles.choiceCard} onClick={() => handleCreate('ai')}>
                <span className={styles.choiceIcon}>✨</span>
                <span className={styles.choiceLabel}>Paste Brief</span>
                <span className={styles.choiceDesc}>Coming Soon</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* US-27: Help button */}
      <HelpButton />
    </div>
  );
}
