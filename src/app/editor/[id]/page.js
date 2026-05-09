'use client';

import { useParams, useRouter } from 'next/navigation';
import { useTimelineData } from '../../lib/storage';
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

  if (!loaded) {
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
          <h1 className={styles.editorTitle}>Timeline Editor</h1>
        </div>
        <div className={styles.controlRight}>
          <button className={styles.actionBtn}>Switch Theme</button>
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
