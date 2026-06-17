'use client';

import { useState, useRef, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import html2canvas from 'html2canvas';
import { useTimelineData, useTimelineIndex } from '../../lib/storage';
import { today, addDays } from '../../lib/utils';
import TimelineBoard from '../../components/TimelineBoard/TimelineBoard';
import HelpButton from '../../components/HelpButton/HelpButton';
import styles from './editor.module.css';

/**
 * Editor page — the main timeline editing screen.
 * Loads task data and per-timeline settings from localStorage,
 * renders the TimelineBoard, and auto-saves on every change.
 */
export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id;
  const { data, setData, loaded, updateSettings } = useTimelineData(id);
  const { timelines, renameTimeline, loaded: indexLoaded } = useTimelineIndex();

  const timelineMeta = timelines.find(t => t.id === id);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const inputRef = useRef(null);
  const boardRef = useRef(null);

  // Settings modal open/close state
  const [showSettings, setShowSettings] = useState(false);

  // ── Global theme (persists across all pages) ──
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

  // ── Rename ──
  useEffect(() => {
    if (timelineMeta) setRenameValue(timelineMeta.name);
  }, [timelineMeta]);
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

  // ── Zoom presets ──
  // dayWidth comes from the per-timeline settings
  const settings = data.settings || {};
  const dayWidth = settings.dayWidth ?? 40;

  const applyZoomPreset = (preset) => {
    if (preset === 'days')   updateSettings({ dayWidth: 40 });
    if (preset === 'weeks')  updateSettings({ dayWidth: 12 });
    if (preset === 'months') updateSettings({ dayWidth: 4 });
  };

  // ── Snapshot export ──
  const handleSnapshot = async () => {
    if (!boardRef.current) return;
    try {
      const canvas = await html2canvas(boardRef.current, {
        backgroundColor: null,
        scale: 2,
        logging: false,
        useCORS: true,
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

  // Active zoom preset name for button highlighting
  const activePreset = dayWidth >= 30 ? 'days' : dayWidth >= 8 ? 'weeks' : 'months';

  // Branding
  const emoji = settings.timelineEmoji || '📋';
  const titleFont = settings.titleFont || 'Inter';
  const headerAccent = settings.headerAccentColor;

  return (
    <div className={styles.editor}>
      {/* ── Control Panel ── */}
      <header
        className={`${styles.controlPanel} ${styles[`cover_${settings.coverHeaderTheme || 'default'}`] || ''}`}
        style={headerAccent ? { borderBottom: `2px solid ${headerAccent}` } : undefined}
      >
        <div className={styles.controlLeft}>
          <button
            className={styles.actionBtn}
            onClick={() => router.push('/')}
            aria-label="Back to dashboard"
          >
            ← Back
          </button>

          {/* Timeline emoji badge */}
          <span className={styles.timelineEmoji} title="Timeline icon">{emoji}</span>

          {/* Editable title */}
          {isRenaming ? (
            <input
              ref={inputRef}
              className={styles.titleInput}
              style={{ fontFamily: titleFont }}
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
              style={{ fontFamily: titleFont }}
              onClick={() => setIsRenaming(true)}
              title="Click to rename timeline"
            >
              {timelineMeta?.name || 'Untitled Timeline'}
            </h1>
          )}
        </div>

        <div className={styles.controlRight}>
          {/* Zoom presets */}
          <div className={styles.zoomControls}>
            {['days', 'weeks', 'months'].map(preset => (
              <button
                key={preset}
                className={`${styles.zoomBtn} ${activePreset === preset ? styles.zoomBtnActive : ''}`}
                onClick={() => applyZoomPreset(preset)}
              >
                {preset.charAt(0).toUpperCase() + preset.slice(1)}
              </button>
            ))}
          </div>



          <button className={styles.actionBtn} onClick={toggleTheme}>
            Switch Theme
          </button>
          <button
            className={`${styles.actionBtn} ${styles.settingsBtn}`}
            onClick={() => setShowSettings(true)}
            aria-label="Open timeline settings"
          >
            ⚙️ Settings
          </button>
          <button
            className={`${styles.actionBtn} ${styles.primaryBtn}`}
            onClick={handleSnapshot}
          >
            📷 Snapshot
          </button>
        </div>
      </header>

      {/* ── Timeline Board ── */}
      <div ref={boardRef} className={styles.boardWrapper}>
        <TimelineBoard
          data={data}
          onDataChange={setData}
          dayWidth={dayWidth}
          settings={settings}
        />
      </div>

      {/* ── Settings Floating Modal ── */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* ── Help Button ── */}
      <HelpButton />
    </div>
  );
}

// ─── Settings Floating Modal Component ───────────────────────────────────────

/**
 * A floating modal with three tabs: Appearance, Grid, and Behavior.
 * All changes are applied instantly via onChange (no Save button needed).
 */
function SettingsModal({ settings, onChange, onClose }) {
  const [tab, setTab] = useState('appearance');

  const s = settings;
  const set = (key, val) => onChange({ [key]: val });

  return (
    <div className={styles.settingsOverlay} onClick={onClose}>
      <div className={styles.settingsModal} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className={styles.settingsHeader}>
          <h2 className={styles.settingsTitle}>Timeline Settings</h2>
          <button className={styles.settingsClose} onClick={onClose} aria-label="Close settings">✕</button>
        </div>

        {/* Tab bar */}
        <div className={styles.settingsTabs}>
          {['appearance', 'grid', 'behavior'].map(t => (
            <button
              key={t}
              className={`${styles.settingsTab} ${tab === t ? styles.settingsTabActive : ''}`}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className={styles.settingsBody}>

          {/* ── Appearance Tab ── */}
          {tab === 'appearance' && (
            <div className={styles.settingsSection}>
              <SettingsLabel>Timeline Icon</SettingsLabel>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                {['📋', '🚀', '📈', '🎨', '💻', '📅', '🎯', '💡', '🛠️', '🏗️', '🧪', '🌟', '🔥', '📊', '🏆'].map(emoji => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => set('timelineEmoji', emoji)}
                    style={{
                      fontSize: '1.3rem',
                      padding: '4px',
                      background: (s.timelineEmoji || '📋') === emoji ? 'var(--accent)' : 'var(--surface-secondary)',
                      border: '1px solid var(--surface-border)',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      width: '38px',
                      height: '38px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.15s ease',
                      boxShadow: (s.timelineEmoji || '📋') === emoji ? '0 0 8px var(--accent)' : 'none',
                      color: 'inherit'
                    }}
                    title={`Select ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>


              <SettingsLabel>Title Font</SettingsLabel>
              <select
                className={styles.settingsSelect}
                value={s.titleFont || 'Inter'}
                onChange={e => set('titleFont', e.target.value)}
              >
                {['Inter', 'Roboto Mono', 'Outfit', 'Playfair Display', 'Space Grotesk'].map(f => (
                  <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                ))}
              </select>

              <SettingsLabel>Header Accent Color</SettingsLabel>
              <div className={styles.colorRow}>
                <input
                  type="color"
                  className={styles.colorPicker}
                  value={s.headerAccentColor || '#2f81f7'}
                  onChange={e => set('headerAccentColor', e.target.value)}
                />
                <button className={styles.clearBtn} onClick={() => set('headerAccentColor', null)}>Clear</button>
              </div>

              <SettingsLabel>Cover Header Theme</SettingsLabel>
              <select
                className={styles.settingsSelect}
                value={s.coverHeaderTheme || 'default'}
                onChange={e => set('coverHeaderTheme', e.target.value)}
              >
                {[
                  { value: 'default', label: 'Default Glass' },
                  { value: 'aurora', label: 'Mesh Aurora Glow' },
                  { value: 'cosmic', label: 'Deep Cosmic Nebula' },
                  { value: 'sunset', label: 'Warm Sunset' },
                  { value: 'synthwave', label: 'Synthwave Grid' }
                ].map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>

              <div className={styles.divider} />

              <SettingsLabel>Task Bar Shape</SettingsLabel>
              <ToggleGroup
                value={s.barShape || 'rounded'}
                options={[
                  { value: 'rounded', label: 'Rounded' },
                  { value: 'sharp',   label: 'Sharp' },
                  { value: 'pill',    label: 'Pill' },
                ]}
                onChange={v => set('barShape', v)}
              />

              <SettingsLabel>Task Bar Height</SettingsLabel>
              <ToggleGroup
                value={s.barHeight || 'normal'}
                options={[
                  { value: 'compact',     label: 'Compact' },
                  { value: 'normal',      label: 'Normal' },
                  { value: 'comfortable', label: 'Comfortable' },
                ]}
                onChange={v => set('barHeight', v)}
              />

              <SettingsLabel>Label Position</SettingsLabel>
              <ToggleGroup
                value={s.labelPosition || 'inside'}
                options={[
                  { value: 'inside', label: 'Inside Bar' },
                  { value: 'above',  label: 'Above Bar' },
                ]}
                onChange={v => set('labelPosition', v)}
              />

              <SettingsRow label="Show duration on bar">
                <Toggle checked={s.showDurationLabel} onChange={v => set('showDurationLabel', v)} />
              </SettingsRow>
            </div>
          )}

          {/* ── Grid Tab ── */}
          {tab === 'grid' && (
            <div className={styles.settingsSection}>
              <SettingsRow label="Show weekends">
                <Toggle checked={s.showWeekends !== false} onChange={v => {
                  set('showWeekends', v);
                  if (!v) {
                    set('workingDaysMode', true);
                  }
                }} />
              </SettingsRow>
              <SettingsRow label="Show dependency lines">
                <Toggle checked={s.showDependencyLines !== false} onChange={v => set('showDependencyLines', v)} />
              </SettingsRow>
              <SettingsRow label="Highlight critical path">
                <Toggle checked={s.highlightCriticalPath} onChange={v => set('highlightCriticalPath', v)} />
              </SettingsRow>
              <SettingsRow label="Show today marker">
                <Toggle checked={s.showTodayMarker !== false} onChange={v => set('showTodayMarker', v)} />
              </SettingsRow>
              <SettingsRow label="Auto-stretch to fill workspace">
                <Toggle checked={s.autoStretchTimeline !== false} onChange={v => set('autoStretchTimeline', v)} />
              </SettingsRow>

              <SettingsLabel>Column Border Style</SettingsLabel>
              <ToggleGroup
                value={s.columnBorderStyle || 'solid'}
                options={[
                  { value: 'solid',  label: 'Solid' },
                  { value: 'dashed', label: 'Dashed' },
                  { value: 'none',   label: 'None' },
                ]}
                onChange={v => set('columnBorderStyle', v)}
              />

              <SettingsLabel>Canvas Background</SettingsLabel>
              <ToggleGroup
                value={s.canvasBackground || 'none'}
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'dots', label: 'Dots' },
                  { value: 'grid', label: 'Grid' },
                ]}
                onChange={v => set('canvasBackground', v)}
              />

              <SettingsLabel>Dependency Style</SettingsLabel>
              <ToggleGroup
                value={s.dependencyStyle || 'curved'}
                options={[
                  { value: 'curved', label: 'Curved' },
                  { value: 'straight', label: 'Straight' },
                  { value: 'right-angle', label: 'Right Angle' },
                ]}
                onChange={v => set('dependencyStyle', v)}
              />

              <div className={styles.divider} />

              <SettingsRow label="Custom canvas bounds">
                <Toggle checked={s.customBoundsEnabled} onChange={v => {
                  set('customBoundsEnabled', v);
                  if (v && (!s.customStart || !s.customEnd)) {
                    set('customStart', today());
                    set('customEnd', addDays(today(), 14));
                  }
                }} />
              </SettingsRow>

              {s.customBoundsEnabled && (
                <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                  <div style={{ flex: 1 }}>
                    <SettingsLabel>Start Date</SettingsLabel>
                    <input
                      type="date"
                      className={styles.settingsInput}
                      style={{ width: '100%' }}
                      value={s.customStart || ''}
                      onChange={e => set('customStart', e.target.value)}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <SettingsLabel>End Date</SettingsLabel>
                    <input
                      type="date"
                      className={styles.settingsInput}
                      style={{ width: '100%' }}
                      value={s.customEnd || ''}
                      onChange={e => set('customEnd', e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Behavior Tab ── */}
          {tab === 'behavior' && (
            <div className={styles.settingsSection}>
              <SettingsLabel>Default Task Duration (days)</SettingsLabel>
              <input
                type="number"
                className={styles.settingsInput}
                min={1} max={90}
                value={s.defaultDuration ?? 3}
                onChange={e => set('defaultDuration', Number(e.target.value))}
                style={{ width: 80 }}
              />

              <SettingsRow label="Exclude weekends from task duration (Working Days)">
                <Toggle 
                  checked={s.showWeekends === false ? true : !!s.workingDaysMode} 
                  disabled={s.showWeekends === false}
                  onChange={v => set('workingDaysMode', v)} 
                />
              </SettingsRow>

              <SettingsLabel>Week starts on</SettingsLabel>
              <ToggleGroup
                value={s.weekStartsOn || 'monday'}
                options={[
                  { value: 'monday', label: 'Monday' },
                  { value: 'sunday', label: 'Sunday' },
                ]}
                onChange={v => set('weekStartsOn', v)}
              />

              <SettingsLabel>Date Display Format</SettingsLabel>
              <ToggleGroup
                value={s.dateDisplayFormat || 'short'}
                options={[
                  { value: 'short',   label: 'Mon 5' },
                  { value: 'medium',  label: 'May 5' },
                  { value: 'numeric', label: '05/05' },
                ]}
                onChange={v => set('dateDisplayFormat', v)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Small reusable UI atoms ──

function SettingsLabel({ children }) {
  return <div className={styles.settingsLabel}>{children}</div>;
}

function SettingsRow({ label, children }) {
  return (
    <div className={styles.settingsRow}>
      <span className={styles.settingsRowLabel}>{label}</span>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      className={`${styles.toggle} ${checked ? styles.toggleOn : ''} ${disabled ? styles.toggleDisabled : ''}`}
      onClick={() => !disabled && onChange(!checked)}
      aria-pressed={checked}
      role="switch"
      disabled={disabled}
    >
      <span className={styles.toggleThumb} />
    </button>
  );
}

function ToggleGroup({ options, value, onChange }) {
  return (
    <div className={styles.toggleGroup}>
      {options.map(opt => (
        <button
          key={opt.value}
          className={`${styles.toggleGroupBtn} ${value === opt.value ? styles.toggleGroupBtnActive : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
