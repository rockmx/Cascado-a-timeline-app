'use client';

import { useState, useRef, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTimelineData, useTimelineIndex } from '../../lib/storage';
import TimelineBoard from '../../components/TimelineBoard/TimelineBoard';
import HelpButton from '../../components/HelpButton/HelpButton';
import styles from './editor.module.css';

/**
 * Editor page — the main timeline editing screen.
 *
 * Loads the task data for the given timeline ID from localStorage,
 * renders the TimelineBoard, and auto-saves on every change.
 */
export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id;
  const { data, setData, loaded } = useTimelineData(id);
  const { timelines, renameTimeline, updateMeta, loaded: indexLoaded } = useTimelineIndex();
  
  const timelineMeta = timelines.find(t => t.id === id);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const inputRef = useRef(null);

  // Keep rename value in sync
  useEffect(() => {
    if (timelineMeta) setRenameValue(timelineMeta.name);
  }, [timelineMeta]);

  // Focus input when editing starts
  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isRenaming]);

  const submitRename = () => {
    const trimmed = renameValue.trim();
    if (trimmed && timelineMeta && trimmed !== timelineMeta.name) {
      renameTimeline(id, trimmed);
    } else if (timelineMeta) {
      setRenameValue(timelineMeta.name);
    }
    setIsRenaming(false);
  };

  const theme = timelineMeta?.theme || 'sleek';

  // Sync theme to document element so global CSS variables take effect
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    return () => {
      // Cleanup when leaving editor (optional, but good practice so dashboard resets or we handle it there)
      document.documentElement.removeAttribute('data-theme');
    };
  }, [theme]);

  const toggleTheme = () => {
    const newTheme = theme === 'sleek' ? 'poppy' : 'sleek';
    updateMeta(id, { theme: newTheme });
  };

  if (!loaded || !indexLoaded) {
    return (
      <div className={styles.editor}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading timeline...</p>
      </div>
    );
  }

  return (
    <div className={styles.editor}>
      {/* ── Control Panel ── */}
      <header className={styles.controlPanel}>
        <div className={styles.controlLeft}>
          <button
            className={styles.actionBtn}
            onClick={() => router.push('/')}
            aria-label="Back to dashboard"
          >
            ← Back
          </button>
          {isRenaming ? (
            <input
              ref={inputRef}
              className={styles.titleInput}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={submitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitRename();
                if (e.key === 'Escape') { 
                  setRenameValue(timelineMeta?.name || ''); 
                  setIsRenaming(false); 
                }
              }}
            />
          ) : (
            <h1 
              className={styles.editorTitle} 
              onClick={() => setIsRenaming(true)}
              title="Click to rename timeline"
            >
              {timelineMeta?.name || 'Untitled Timeline'}
            </h1>
          )}
        </div>
        <div className={styles.controlRight}>
          <button className={styles.actionBtn} onClick={toggleTheme}>
            Switch Theme
          </button>
          <button className={`${styles.actionBtn} ${styles.primaryBtn}`}>
            📷 Snapshot
          </button>
        </div>
      </header>

      {/* ── Timeline Board (US-05 through US-09) ── */}
      <TimelineBoard data={data} onDataChange={setData} />

      {/* ── Help Button (US-27) ── */}
      <HelpButton />
    </div>
  );
}
