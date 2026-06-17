'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTimelineIndex } from './lib/storage';
import { TEMPLATES } from './lib/templates';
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
    document.documentElement.setAttribute('data-theme', saved);
  }, []);

  const toggleTheme = () => {
    const nextTheme = globalTheme === 'sleek' ? 'poppy' : 'sleek';
    setGlobalTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('cascado_global_theme', nextTheme);
  };

  // ── Create from scratch ──
  const handleCreateBlank = () => {
    const id = createTimeline('Untitled Timeline');
    if (id) {
      router.push(`/editor/${id}`);
    }
    setShowChoice(false);
  };

  // ── Create from template ──
  const handleCreateFromTemplate = (template) => {
    const tasks = template.generateTasks();
    const initialData = {
      tasks,
      settings: template.settings,
    };
    const id = createTimeline(template.name, 'sleek', initialData);
    if (id) {
      router.push(`/editor/${id}`);
    }
    setShowChoice(false);
  };

  // Legacy handler for EmptyState component
  const handleCreate = (method) => {
    if (method === 'ai') {
      alert('AI Generation is coming soon! We are currently finalizing the AI engine.');
      return;
    }
    setShowChoice(true);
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

      {/* ── Template Selection Modal ── */}
      {showChoice && (
        <div className={styles.overlay} onClick={() => setShowChoice(false)}>
          <div className={styles.templateModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.templateHeader}>
              <h2 className={styles.templateTitle}>Create New Timeline</h2>
              <p className={styles.templateSubtitle}>Start from a template or build from scratch</p>
            </div>

            <div className={styles.templateGrid}>
              {/* Blank / From Scratch card */}
              <button className={styles.templateCard} onClick={handleCreateBlank}>
                <div className={styles.templateCardAccent} style={{ background: 'var(--surface-border)' }} />
                <div className={styles.templateCardBody}>
                  <span className={styles.templateEmoji}>📋</span>
                  <span className={styles.templateName}>Blank Timeline</span>
                  <span className={styles.templateDesc}>Start with an empty canvas and build manually</span>
                  <div className={styles.templateTags}>
                    <span className={styles.templateTag}>Empty</span>
                    <span className={styles.templateTag}>Customizable</span>
                  </div>
                </div>
              </button>

              {/* Template cards */}
              {TEMPLATES.map(template => (
                <button
                  key={template.id}
                  className={styles.templateCard}
                  onClick={() => handleCreateFromTemplate(template)}
                >
                  <div
                    className={styles.templateCardAccent}
                    style={{ background: `linear-gradient(135deg, ${template.accentColor}, ${template.accentColor}88)` }}
                  />
                  <div className={styles.templateCardBody}>
                    <span className={styles.templateEmoji}>{template.emoji}</span>
                    <span className={styles.templateName}>{template.name}</span>
                    <span className={styles.templateDesc}>{template.description}</span>
                    <div className={styles.templateTags}>
                      {template.tags.map(tag => (
                        <span key={tag} className={styles.templateTag}>{tag}</span>
                      ))}
                    </div>
                  </div>
                </button>
              ))}

              {/* AI card (coming soon) */}
              <button className={`${styles.templateCard} ${styles.templateCardDisabled}`} onClick={() => {
                alert('AI Generation is coming soon! We are currently finalizing the AI engine.');
              }}>
                <div className={styles.templateCardAccent} style={{ background: 'linear-gradient(135deg, #d29922, #f0883e)' }} />
                <div className={styles.templateCardBody}>
                  <span className={styles.templateEmoji}>✨</span>
                  <span className={styles.templateName}>AI from Brief</span>
                  <span className={styles.templateDesc}>Paste a project brief and let AI generate your timeline</span>
                  <div className={styles.templateTags}>
                    <span className={styles.templateTag}>Coming Soon</span>
                  </div>
                </div>
              </button>
            </div>

            <button className={styles.templateClose} onClick={() => setShowChoice(false)} aria-label="Close">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* US-27: Help button */}
      <HelpButton />
    </div>
  );
}
