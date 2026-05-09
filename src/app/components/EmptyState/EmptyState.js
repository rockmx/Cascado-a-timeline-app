import styles from './EmptyState.module.css';

/**
 * US-01: Empty state shown to first-time users.
 * Two CTA cards: "Start from Scratch" and "Paste Your Brief".
 */
export default function EmptyState({ onCreate }) {
  return (
    <div className={styles.emptyState}>
      <h1 className={styles.title}>Create your first timeline</h1>
      <p className={styles.subtitle}>
        Choose how you want to start — build manually or let AI do the heavy lifting.
      </p>
      <div className={styles.ctaRow}>
        <button
          className={styles.ctaCard}
          onClick={() => onCreate('scratch')}
          aria-label="Start a timeline from scratch"
        >
          <span className={styles.icon}>📋</span>
          <span className={styles.label}>Start from Scratch</span>
          <span className={styles.desc}>Add tasks manually with full control</span>
        </button>
        <button
          className={styles.ctaCard}
          onClick={() => onCreate('ai')}
          aria-label="Generate a timeline from a brief using AI"
        >
          <span className={styles.icon}>✨</span>
          <span className={styles.label}>Paste Your Brief</span>
          <span className={styles.desc}>AI extracts tasks from your text instantly</span>
        </button>
      </div>
    </div>
  );
}
