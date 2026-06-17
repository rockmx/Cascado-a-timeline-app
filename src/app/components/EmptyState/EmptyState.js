import styles from './EmptyState.module.css';

/**
 * US-01: Empty state shown to first-time users.
 * Single CTA to open the template selection modal.
 */
export default function EmptyState({ onCreate }) {
  return (
    <div className={styles.emptyState}>
      <h1 className={styles.title}>Create your first timeline</h1>
      <p className={styles.subtitle}>
        Choose a template to get started fast, or build from scratch.
      </p>
      <div className={styles.ctaRow}>
        <button
          className={styles.ctaCard}
          onClick={() => onCreate('scratch')}
          aria-label="Create a new timeline"
        >
          <span className={styles.icon}>🚀</span>
          <span className={styles.label}>Get Started</span>
          <span className={styles.desc}>Choose a template or start blank</span>
        </button>
      </div>
    </div>
  );
}
