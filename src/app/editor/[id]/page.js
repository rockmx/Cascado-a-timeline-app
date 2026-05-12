'use client';

import { useState, useRef, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import html2canvas from 'html2canvas';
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
  const boardRef = useRef(null);
  const [zoom, setZoom] = useState('days'); // 'days', 'weeks', or 'months'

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

  const [globalTheme, setGlobalTheme] = useState('sleek');

  // Load global theme on mount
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

  const dayWidth = zoom === 'days' ? 40 : zoom === 'weeks' ? 12 : 4;

  const handleSnapshot = async () => {
    if (!boardRef.current) return;
    
    try {
      // We want to capture the board including the background grid
      const canvas = await html2canvas(boardRef.current, {
        backgroundColor: null, // respect transparency
        scale: 2, // high quality
        logging: false,
        useCORS: true
      });
      
      const link = document.createElement('a');
      link.download = `${timelineMeta?.name || 'timeline'}-snapshot.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Snapshot failed:', err);
      alert('Snapshot failed. Please try again.');
    }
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
          <div className={styles.zoomControls}>
            <button 
              className={`${styles.zoomBtn} ${zoom === 'days' ? styles.zoomBtnActive : ''}`}
              onClick={() => setZoom('days')}
            >
              Days
            </button>
            <button 
              className={`${styles.zoomBtn} ${zoom === 'weeks' ? styles.zoomBtnActive : ''}`}
              onClick={() => setZoom('weeks')}
            >
              Weeks
            </button>
            <button 
              className={`${styles.zoomBtn} ${zoom === 'months' ? styles.zoomBtnActive : ''}`}
              onClick={() => setZoom('months')}
            >
              Months
            </button>
          </div>
          <button className={styles.actionBtn} onClick={toggleTheme}>
            Switch Theme
          </button>
          <button 
            className={`${styles.actionBtn} ${styles.primaryBtn}`}
            onClick={handleSnapshot}
          >
            📷 Snapshot
          </button>
        </div>
      </header>

      {/* ── Timeline Board (US-05 through US-09) ── */}
      <div ref={boardRef} className={styles.boardWrapper}>
        <TimelineBoard data={data} onDataChange={setData} dayWidth={dayWidth} />
      </div>

      {/* ── Help Button (US-27) ── */}
      <HelpButton />
    </div>
  );
}
